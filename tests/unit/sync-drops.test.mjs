import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cleanText, tweetFromFx } from '../../scripts/sync-drops.mjs';

const MEDIA = 'https://t.co/Wqu4J8mppn';

function syndicationTweet(caption, { media = MEDIA, extra = '' } = {}) {
  const text = `${caption}${caption ? ' ' : ''}${media}${extra}`;
  return {
    text,
    display_text_range: [0, caption.length],
    entities: { media: [{ url: media }] },
  };
}

describe('cleanText', () => {
  it('keeps an emoji caption and drops the trailing media t.co link', () => {
    const caption = 'HAPPY NEW YEARS 🎉🎆';
    assert.equal(cleanText(syndicationTweet(caption)), caption);
  });

  it('does not leave a t.co prefix when display_text_range is UTF-16', () => {
    // Two supplementary-plane emoji make UTF-16 length two greater than the code-point
    // length. Slicing by code points with the UTF-16 end index used to keep " h".
    const caption = 'CLASSIC 😭😭';
    const tweet = syndicationTweet(caption);
    assert.equal(tweet.display_text_range[1], [...caption].length + 2);
    assert.equal(cleanText(tweet), caption);
    assert.equal(cleanText(tweet).endsWith('h'), false);
  });

  it('drops a longer leftover when three emoji would have leaked " ht"', () => {
    const caption = '😂😂😂';
    assert.equal(cleanText(syndicationTweet(caption)), caption);
  });

  it('keeps skin-tone emoji and variation selectors intact', () => {
    const caption = 'That time of the year again 🎅🏼';
    assert.equal(cleanText(syndicationTweet(caption)), caption);
    assert.equal(cleanText(syndicationTweet('😭💯✌️')), '😭💯✌️');
  });

  it('leaves BMP-only captions unchanged and still strips the media link', () => {
    const caption = 'me last night';
    assert.equal(cleanText(syndicationTweet(caption)), caption);
  });

  it('expands remaining t.co links and decodes HTML entities', () => {
    const tweet = {
      text: 'see https://t.co/abc123 &amp; more',
      display_text_range: [0, 'see https://t.co/abc123 &amp; more'.length],
      entities: {
        urls: [{ url: 'https://t.co/abc123', expanded_url: 'https://example.com/x' }],
      },
    };
    assert.equal(cleanText(tweet), 'see https://example.com/x & more');
  });
});

describe('tweetFromFx', () => {
  it('maps FxTwitter code-point ranges so emoji captions survive cleanText', () => {
    const caption = 'HAPPY NEW YEARS 🎉🎆';
    const raw = `${caption} ${MEDIA}`;
    const mapped = tweetFromFx({
      text: caption,
      raw_text: {
        text: raw,
        display_text_range: [0, [...caption].length],
        facets: [
          {
            type: 'media',
            original: MEDIA,
            replacement: 'https://x.com/internetgrails/status/1/video/1',
          },
        ],
      },
      created_at: 'Thu Dec 31 18:20:49 +0000 2026',
      created_timestamp: 1798738849,
      author: {
        name: 'internet grails',
        screen_name: 'internetgrails',
        avatar_url: 'https://pbs.twimg.com/profile_images/1/abc_normal.jpg',
      },
      likes: 7,
      media: { all: [] },
    });
    assert.deepEqual(mapped.display_text_range, [0, caption.length]);
    assert.equal(cleanText(mapped), caption);
  });
});
