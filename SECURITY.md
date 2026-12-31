# Security Policy

Serum is a local coding-agent harness. It runs with the permissions of the
user account that starts it. Treat model-generated commands, tool calls, and
workspace content as untrusted.

## Supported versions

Serum is pre-alpha. Security fixes land on `main`. There are no supported
release lines yet.

| Version | Supported |
|---|---|
| `main` | Yes |
| Any tagged pre-release, once they exist | Latest tag only |

## Reporting a vulnerability

**Do not open a public GitHub issue for a suspected vulnerability.**

Use one of these paths:

1. **GitHub private vulnerability reporting** (preferred): open a draft
   advisory from this repository's Security tab.
2. **Email** `eric@sourceblender.com` with the subject prefix
   `[serum-security]`.

Please include:

- A description of the issue and its impact
- Steps to reproduce, or a proof of concept with synthetic data
- The affected commit or version
- Any known mitigations

Do not send live tokens, API keys, private transcripts, or captured memory.
We will coordinate a fix and disclosure with you.

## Trust model

Serum treats the local user account, and files writable by that account, as
inside the same trust boundary as the Serum process. If an attacker can
already modify the home directory, workspace, shell startup files,
environment, or Serum configuration, they can generally influence Serum or
other local developer tools.

Prompt injection through repository files, comments, command output, or model
responses is expected for a coding agent. Isolation comes from limiting the
files, credentials, processes, and network services Serum can reach: a
dedicated user, container, virtual machine, or other sandbox.

## In scope

- The Serum CLI, workspace packages, and repository code
- Credential handling for configured model providers
- Capability or sandbox escapes that cross an operating-system privilege
  boundary
- Dependency issues that are reachable through Serum

## Out of scope

- Local code execution that uses the permissions Serum was given on purpose
- Behavior of user-installed extensions, skills, MCP servers, or tools
- Risks from running Serum in an untrusted repository
- Prompt injection that does not cross a privilege boundary
- Reports that require prior write access to user-controlled local state
- Exposed secrets that belong to the reporter or a third party
- Malicious model output presented as a vulnerability by itself
- User-approved or user-initiated local actions
- Denial of service that requires trusted local input against a local agent

## Notes for reporters

The most useful reports show a current, reproducible security-boundary bypass
with demonstrated impact. Include the affected path, commit SHA, and
configuration when you can.
