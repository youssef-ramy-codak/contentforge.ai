# YouTube publishing reference

Docs read: 2026-12-02. Code constants in `lib/connectors/youtube.ts` follow the
URLs below.

## Upload

- Endpoint: `POST https://www.googleapis.com/upload/youtube/v3/videos`
  with `uploadType=resumable` and writable `part=snippet,status`.
- Start request: bearer access token, JSON metadata, `X-Upload-Content-Length`,
  and `X-Upload-Content-Type`. A successful start responds `200` and a secret
  `Location` session URI.
- Transfer: `PUT` binary chunks with `Content-Range`. Successful unfinished
  sessions respond `308` and may include a `Range` header; completion responds
  `201` and returns the created video. To recover a dropped response, query the
  session with an empty `PUT` and `Content-Range: bytes */<total>`. Google says
  session URIs have finite lifetimes; it documents `404` as an expired session,
  at which point the upload can restart from byte zero.
- Supported upload scopes include `youtube.upload`. The connector also uses
  `youtube.readonly` to identify the owner's channel with `channels.list` and
  `youtube.force-ssl` for the required top-level first comment.
- A short vertical video under 3 minutes becomes a Short automatically; the
  API has no Shorts flag.

## Quota, consent, and verification

- The current quota calculator documents a dedicated `videos.insert` bucket:
  1 unit per call, 100 calls per day by default. Other methods share a default
  10,000 units per day; `commentThreads.insert` costs 50 units. The daily quota
  resets at midnight Pacific Time. Check the actual Google Cloud quota before
  authorizing any real upload.
- OAuth External consent in Testing gives refresh tokens a 7-day lifetime when
  requesting YouTube scopes. The app must move to In production to avoid that
  Testing-mode expiry before a durable connection is considered ready.
- The requested YouTube scopes are sensitive account scopes. Google's OAuth
  guidance requires verification for public apps using sensitive scopes, with
  brand, verified-domain, privacy-policy, and end-to-end demonstration
  requirements. A single-owner/test-user scenario may be used for development,
  but it is not a substitute for production verification.
- Do not publish public videos until the owner confirms. Initial verification
  must use `privacyStatus=private`.

## Official sources

- Upload method: <https://developers.google.com/youtube/data/reference/rest/v3/videos/insert>
- Resumable protocol: <https://developers.google.com/youtube/data/guides/using_resumable_upload_protocol>
- Top-level comment: <https://developers.google.com/youtube/data/reference/rest/v3/commentThreads/insert>
- OAuth scopes: <https://developers.google.com/identity/protocols/oauth2/scopes>
- Quota calculator: <https://developers.google.com/youtube/data/determine_quota_cost>
- OAuth verification requirements: <https://support.google.com/cloud/answer/13464321>
- OAuth Testing refresh-token behavior: <https://developers.google.com/identity/protocols/oauth2>
- Vercel Cron plan timing: <https://vercel.com/i/event-driven-architecture>
