# HeaderKit Privacy Policy

Last updated: July 14, 2026

HeaderKit modifies HTTP request and response headers, cookies, and redirects
according to rules created by the user. This policy explains how HeaderKit
handles data.

## Data handled by HeaderKit

HeaderKit stores the following data locally in the user's browser:

- User-created profiles, including header and cookie names and values, redirect
  targets, and URL or resource-type filters.
- Profile state and preferences, including enabled states and Agent Mode
  settings.
- Tab or window identifiers and labels when the user creates a tab or window
  filter.

HeaderKit may access tab titles, URLs, tab identifiers, and window identifiers
to let the user create tab or window filters. It does not read page content or
inspect existing request or response header values.

Header or cookie values entered by the user may contain authentication
information. HeaderKit treats those values as part of the local configuration
and does not send them to the developer.

## How data is used

The data is used only to provide HeaderKit's user-facing features: saving the
user's configuration, applying the requested network rules, displaying active
rule status, importing or exporting profiles, and supporting tab or window
filters.

HeaderKit has no accounts, analytics, advertising, telemetry, or
developer-operated servers. The developer does not collect or receive the data
handled by the extension.

## Agent Mode and local data transfer

Agent Mode is optional and disabled by default. When the user explicitly
enables it, HeaderKit connects to a HeaderKit CLI process started by the user on
the same computer at `127.0.0.1`. While connected, the local CLI can read and
modify HeaderKit profiles and can request tab and window metadata. This data is
sent only between the extension and the user-controlled local CLI; it is not
sent to the developer or to any third party.

Disabling Agent Mode closes the connection. Users should only enable Agent Mode
when they trust the local CLI process.

## Sharing and sale

HeaderKit does not sell, rent, share, or transfer user data to the developer,
advertisers, data brokers, or other third parties.

## Retention and deletion

Configuration data remains in Chrome's local extension storage until the user
edits or deletes it, clears the extension's data, or uninstalls HeaderKit.
Exported files are controlled by the user. HeaderKit does not retain data on
external servers.

## Chrome Web Store Limited Use

HeaderKit's use of information received from Chrome APIs complies with the
Chrome Web Store User Data Policy, including the Limited Use requirements.
Information is used only to provide or improve HeaderKit's single purpose. It
is not used or transferred for unrelated purposes, personalized advertising,
creditworthiness, or lending.

## Changes

Material changes to this policy will be published on this page with an updated
date.
