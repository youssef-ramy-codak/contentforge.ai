# Social publishing readiness

This file documents the publisher's current code paths and the provider setup
that must be completed before live publishing can pass an account-level test.
Connector unit tests use mocked provider responses and never publish to real
accounts.

## Supported targets

| Platform | Post flow | First reply/comment | Additional requirement |
| --- | --- | --- | --- |
| Facebook Page | Graph API Page feed/photo/video | Page comment endpoint | Page access token and Meta permissions for Page posts and engagement |
| Instagram professional account | Graph API media container then publish | Media comment endpoint | Professional account linked to a Page and publishing/comment permissions |
| Threads | Create a Threads container then publish it | Reply container then publish | Threads app, tester/approved account, `threads_content_publish` and `threads_manage_replies`; one media item |
| TikTok | Content Posting API video upload | Not supported by this API path | Creator consent/privacy options; a follow-up status poll is required before the target is marked done |
| YouTube | Resumable video upload | Top-level comment | OAuth consent and YouTube Data API quota; defaults to private unless public publishing is explicitly configured |
| LinkedIn personal profile | Posts API | Social Actions comment endpoint | `w_member_social`; comments additionally require `w_member_social_feed` |

The worker treats a lost response or a successful response without a post ID as
an unknown outcome. It stops automatic retries for potentially public posts or
comments so a network interruption cannot silently duplicate content.

## OAuth callback URLs

Register these exact URLs on each provider's developer application:

```text
https://<production-domain>/api/publishing/callback/facebook
https://<production-domain>/api/publishing/callback/instagram
https://<production-domain>/api/publishing/callback/threads
https://<production-domain>/api/publishing/callback/tiktok
https://<production-domain>/api/publishing/callback/youtube
https://<production-domain>/api/publishing/callback/linkedin
```

Threads requires its own app and OAuth flow at `threads.com`; Facebook or
Instagram consent alone does not connect Threads. Its video/image URL must be
publicly fetchable by Meta. The composer accepts JPEG/PNG images and MP4/MOV
videos for Threads, limits images to 8 MiB, videos to 1 GiB and five minutes,
and counts captions in UTF-8 bytes up to 500.

## Environment variables

The server needs the applicable platform client ID/key and secret from
`.env.example`. Provider secrets belong in server-only environment variables;
they must never use a `NEXT_PUBLIC_` prefix. An account connection is needed on
each network before posting there.

## Current verification boundary

Local tests exercise connector requests with mock responses. They do not prove
that provider app review, production permissions, account linking, quotas,
callback registration, or account-specific privacy settings are complete.
Complete the provider OAuth setup and use a private/test audience on the first
real post. No real content should be published as part of automated tests.

## Official provider references

- Meta Page feed: <https://developers.facebook.com/docs/graph-api/reference/page/feed/>
- Meta object comments: <https://developers.facebook.com/docs/graph-api/reference/object/comments/>
- Threads getting started and permissions: <https://developers.facebook.com/documentation/threads/get-started>
- Threads publishing: <https://developers.facebook.com/documentation/threads/reference/publishing>
- TikTok Content Posting API: <https://developers.tiktok.com/doc/content-posting-api-get-started/>
- LinkedIn Posts API: <https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api?view=li-lms-2026-09>
- LinkedIn Comments API: <https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/comments-api?view=li-lms-2026-03>
