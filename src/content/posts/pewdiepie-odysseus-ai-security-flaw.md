---
type: news
title: "PewDiePie's Odysseus AI Could Be Hijacked by One News Headline"
summary: Security researchers found a critical flaw in Odysseus, PewDiePie's free AI assistant. A bad headline or calendar invite could make it run commands. Here's the fix.
date: 2026-12-24T17:20:00.000Z
breaking: true
author: zachary-adams
tags: [youtube, creators, news]
credits:
  - name: 'Endor Labs, Peyton Kennedy, December 16, 2026'
    url: https://www.endorlabs.com/learn/bro-your-ai-is-leaking-we-found-two-security-vulnerabilities-in-pewdiepies-odysseus-ai-workspace
  - name: 'Dexerto, Dylan Horetski, December 24, 2026'
    url: https://www.dexerto.com/youtube/pewdiepies-custom-ai-assistant-could-be-hijacked-by-a-single-news-headline-3439197/
  - name: 'Tom''s Hardware, Andrew Heinzman, December 23, 2026'
    url: https://www.tomshardware.com/tech-industry/artificial-intelligence/pewdiepies-uncensored-odysseus-ai-agent-hit-by-critical-prompt-injection-flaw-rss-headlines-and-calendar-invites-can-execute-malicious-commands-with-no-stable-patch-yet
---

PewDiePie built an AI assistant that reads the news for you. It turns out the news could talk back.

Odysseus is the free, open-source assistant he released in May. It runs on your own computer and can handle your email, calendar and files. You can also schedule "check-ins," where it wakes up and catches you up on the day.

That was the problem. Endor Labs researcher Peyton Kennedy found that a single headline in a news feed, or a calendar invite, could carry hidden orders. Odysseus could mistake them for yours and run commands on your computer while you slept. No sketchy link required. Whether it worked depended on the AI model, since some refused.

The project's own advisory rates the flaw critical. The same research turned up a second, moderate bug involving shared documents.

**If you run Odysseus:** version 1.0.3 and earlier are affected. Endor Labs says to move to the patched test build, 1.0.4-dev.s1. As of its December 16 report, there was no stable release with the fix. Can't update? Turn off check-ins that read news feeds, calendars or outside tools, then look through your history for anything you didn't ask for.

**If you just watch the videos:** you're fine. Carry on.
