---
title: building the polars vault bot
date: 2026-12-12
summary: three weeks of discord finding new ways to surprise me
tags: [python, discord, sqlite]
---

the vault is my discord server where i keep resources. some of it is free for anyone who's verified and some of it is premium, which you get by buying it or by inviting people. for a while i ran all of that by hand. someone would send a screenshot of their payment, i'd check it, give them the role and then forget to close the ticket. that got old fast, so on november 23rd i started on a bot to do it for me. it was called polars helper back then. it's on v2.4 now.

it's python with discord.py, sqlite for storage, and it runs on railway. everything the bot sends uses discord's components v2 layouts instead of embeds, which comes back to bite me further down.

what it does right now:

- `/setup` is a dashboard for picking which channels are free and which are premium, plus prices and payment methods
- `/buy` opens a private ticket, you upload your proof, i approve it with a button and the role gets handed out
- `/orders` lets me look up any old order and its proof
- uploaders post resources with `/upload-resource` and they land in the right forum with a download button
- `/drops` to browse and search everything in the vault
- invite rewards, vouches and member submissions

i built it in phases and wouldn't call a phase done until i'd tried it in the real server. that rule ended up mattering a lot, because most of the bugs below passed every test and then fell over the first time they met actual discord.

## things that went wrong

the first real wall was permissions. premium channels should only show up if you're verified and also a buyer or an invite reward winner. discord can't say that. role permissions on a channel just add together, so if buyers can see a channel then a buyer who never verified can see it too. what i ended up doing was giving the bot its own role called premium access. it gets handed out when you have verified plus one of the other two and taken away when you don't, and premium channels only let that one role in. a bot that adds and removes roles by itself can do real damage if something's set up wrong, so it refuses to touch anyone if the verified, buyers or invite role is missing or there are two of them. i'd rather it do nothing than strip the whole server.

then proof images stopped showing. i'd moved payment screenshots out of the database and into files, and after that "review proof" showed the heading and the time and no picture. the file was there, the checksum matched, nothing in the logs. turns out with components v2 an uploaded file only shows up if something in the layout points at it with `attachment://filename`. i was attaching the image and never pointing at it. the fix was a few lines and finding it took most of an evening. orders from before the change still have the same problem in one spot, i left that alone since they're all closed anyway.

the next one was kind of embarrassing. the first version of uploads put the resource files right on the forum post as attachments. which means anyone who can see the post can download them, and the whole free vs premium thing is pointless. so the files came off the post. the bot keeps them itself, and the download button checks your roles when you press it and sends the files to you privately. the buttons are registered once for every post at startup, so they keep working after a restart without the bot needing to remember each post.

i also locked every resource post so the forums wouldn't fill up with replies. a few days later i found out discord greys out the buttons on a locked post for anyone without manage posts, so every normal member was looking at a download button they couldn't press. i only caught it with "view server as role". on the next start the bot unlocked all of them, and members still can't reply because the forums don't give them permission to post in threads, which is what i wanted from locking in the first place.

then storage ran out. the railway volume is 500 mb, about 382 of it was used, and the bot keeps 100 mb free so the database never runs out of room. that meant it started refusing uploads with roughly 635 mb of resources still waiting. a bigger volume wasn't happening, so now the files live in a private channel on a separate server that only me and the bot are in. each file gets posted there, downloaded again and checked against its sha-256 before the resource goes live, and when someone presses download it grabs a fresh link and checks it again. the old files moved over on startup, one per second so discord wouldn't get mad.

and a small one i liked. new drops announcements link to each resource using its title as the link text. a test resource with `https://example.com` in the title came out as raw markdown instead of a link. discord just won't render a masked link if the text has `https://` in it, even escaped, even with an invisible character stuck in the middle. so now the bot strips the `https://` out of the title before using it as link text and that's that.

## where it's at

the test suite is a bit over 400 tests now. nearly all of them run against fake discord objects, which is why i keep a second bot called mako in a test server, and nothing goes to the real vault until it's worked there first. next up is proper backups for the proof images, since right now if that volume dies they go with it.
