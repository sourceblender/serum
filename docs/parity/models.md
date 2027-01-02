# Models

Owner: Shiori. Providers, sign-in, model catalog, MCP, system prompt, retries, schema and telemetry.

See [README.md](README.md) for how to read and update a row.

## Login

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M1 | matched | /login lists providers and guides the user through that provider's OAuth or API-key flow, saving the credential to auth.json | providers.md:12, models.md:17, models.md:5 | ca/oauth-selector, ca/model-runtime-auth-options, ca/auth-storage | `serum/chat_login_tests.blood` |
| M2 | matched | /login <provider> takes the provider ID or display name, case-insensitively and without fuzzy matching | providers.md:12 | ca/provider-matching | `serum/chat_login_tests.blood` |
| M3 | matched | The login list puts preferred partners (Radius, OpenRouter) first with a star, then the rest alphabetically | - | ai/preferred-providers, ca/oauth-selector | `chat_login_tests "the list starts with the preferred partners, and goes on by name"`. Serum has no Radius yet (M73) |
| M4 | matched | The login list shows each provider's status: stored, environment, models.json key or command, or not configured | - | ca/oauth-selector, ca/model-registry | `login_states_tests`, `chat_login_tests` |
| M5 | matched | /login offers "Sign in with an account" for providers with OAuth and "Sign in with an API key" for providers with a key flow | subscriptions.md:12, subscriptions.md:22 | ca/oauth-selector, ca/model-runtime-auth-options | `serum/chat_login_tests.blood`. Only OpenAI and OpenRouter have accounts so far |
| M6 | matched | Browser sign-in catches the redirect on a loopback callback server, checks the state value and shows a sign-in result page | subscriptions.md:12 | ai/oauth-callback-server, ai/anthropic-oauth | `sign_in_tests`, `openrouter_sign_in_tests`; Node-only flow; needs a local HTTP listener |
| M7 | matched | On a remote machine the final redirect URL or the code can be pasted back into Pi instead of the browser callback | providers.md:12, subscriptions.md:12, models.md:278 | ai/oauth-callback-server, ai/anthropic-oauth, ai/openrouter-oauth, ca/suite/regressions/5433-extension-oauth-prompt-input | `sign_in_tests`, `openrouter_sign_in_tests` |
| M8 | todo | When the preferred callback port is taken, sign-in falls back to a free port (Anthropic) or to the pasted URL (Codex) | - | ai/anthropic-oauth, ai/openai-codex-oauth | The ChatGPT test in `mcp/chatgpt_sign_in_tests` ("another login may have the usual port") verifies only ChatGPT's free-port fallback. Anthropic browser sign-in is absent (M39). For Codex, `mcp/codex_sign_in_tests` ("what is pasted is read as pi reads it, also when another program has the port") has the fallback to the pasted URL. |
| M9 | matched | Device-code sign-in shows a code, polls until approval, honours slow_down and stops on expiry, denial or cancel | subscriptions.md:12 | ai/oauth-device-code, ai/kimi-coding-oauth, ai/xai-oauth, ai/github-copilot-oauth | `device_code_tests` has the waiting for every service, `code_sign_in_tests` what xAI and Kimi Code say, and `sign_in_code_tests` the code in the chat. GitHub Copilot's own sign-in has its own row |
| M10 | matched | Pressing Enter in the device-code dialog opens the login URL and copies the code; a provider can disable either action | custom-provider.md:126 | ca/login-dialog-device-code | `sign_in_code_tests`, for the sign-ins that extensions bring |
| M11 | matched | A key in the login dialog copies the sign-in URL to the clipboard | - | ca/auth-url-copy | OpenRouter's sign-in side by side with Pi 1.12.0 in `parity/reconcile_clipboard.py`; an MCP server's in `clipboard_paste_tests.blood`. |
| M12 | matched | Sign-in only opens http(s) URLs and strips control characters from displayed URLs | - | ca/login-dialog-device-code, ai/github-copilot-oauth, ai/xai-oauth | `mcp_login_tests` |
| M13 | matched | OAuth credentials are refreshed automatically before they expire, and concurrent refreshes are serialised so a rotated token is used once | subscriptions.md:12 | ai/models-runtime, ai/oauth-auth, ca/auth-storage | `packages/serum/account_tokens_tests.blood`, three at a time |
| M14 | matched | A failed OAuth refresh keeps the stored credential and reports an error instead of falling back to an environment key | - | ai/models-runtime, ca/auth-storage | `packages/serum/account_tokens_tests.blood`; both programs with a made-up login |
| M15 | matched | Shutting down or replacing a session waits until an OAuth refresh in flight has been saved | - | ca/suite/regressions/11692-dispose-waits-for-oauth-refresh | `packages/serum/account_tokens_tests.blood`: a stop during a renewal |
| M16 | matched | After login Pi refreshes the catalog (at most 15 seconds) and selects a suitable model, preferring a saved choice | - | ca/suite/regressions/7027-credential-refresh-hang || `serum/first_login_tests.blood`, three tests: the saved or usual model, each way to find none, and the whole path through the chat. Pi 1.12.0 and Serum chose the same model in a real terminal |
| M17 | matched | /logout removes the stored credential only; environment variables, models.json auth and provider-side access stay | providers.md:12, models.md:17, subscriptions.md:12 | ca/auth-logout, ai/models-runtime | `serum/chat_login_tests.blood` "the chat asks who to log in to and how, saves the key for its owner only, and forgets it again"; `auth_login_tests` for the command |
| M18 | matched | pi auth login <provider> signs in from the shell and requires an interactive terminal | - | ca/auth-login, ca/auth-terminal | `auth_login_tests`; command documented in cli.md (other lane) |
| M19 | matched | pi auth login --no-browser uses a sign-in method that opens no browser; --api-key stores an API key instead | - | ca/auth-login | `auth_login_tests` |
| M20 | matched | pi auth logout <provider> removes one stored credential and succeeds when nothing is stored | - | ca/auth-logout | `auth_login_tests` |
| M21 | matched | pi auth check reports whether a provider is ready, optionally as JSON and without refreshing OAuth | - | ca/auth-check | `auth_check_tests`, `chatgpt_login_tests` |
| M22 | matched | Credential print commands output the resolved API key or bearer token, refreshing expired OAuth first | - | ca/credential-print | `auth_check_tests`, `chatgpt_login_tests`; prints secrets by design |

## Credentials

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M23 | matched | Credential precedence is runtime --api-key, then auth.json, then models.json apiKey, then environment or ambient cloud credentials | models.md:17 | ca/runtime-credentials, ai/models-runtime, ca/model-registry | serum/run_key_tests "it goes to the provider whose model was named, and to nobody else" and serum/auth_login_tests. Cloud logins: serum/run_model_tests "Google Cloud takes an API key, or a login with a project and a location" |
| M24 | matched | --api-key is used for the run without being written to auth.json | models.md:17 | ca/runtime-credentials | serum/run_key_tests "nothing of it is saved" |
| M25 | different | auth.json is created readable by its owner only, and an existing file's mode is kept | providers.md:12 | ca/auth-storage | `auth_login_tests`. Serum always makes the file readable by its owner only, also one that was open to others |
| M26 | matched | auth.json writes are locked across processes, keep unrelated external edits and never overwrite a malformed file | - | ca/auth-storage | `auth_login_tests` |
| M27 | matched | An API key can come from the provider's environment variable, which must be set in the process that starts Pi | providers.md:22, models.md:17, models.md:274 | ai/env-api-keys, ai/providers | serum/run_model_tests "each provider gets the prompt at its own address, with its own key" |
| M28 | matched | Generic GitHub tokens (GH_TOKEN, GITHUB_TOKEN) are not treated as Copilot credentials | - | ai/env-api-keys | ai/providers_tests "every key is read from the variables pi reads, in its order": only COPILOT_GITHUB_TOKEN. With GH_TOKEN and GITHUB_TOKEN set, the program lists no Copilot model |
| M29 | different | A key in auth.json starting with ! runs a command and uses its trimmed output, cached for the process lifetime | providers.md:75 | ca/resolve-config-value, ca/auth-storage | serum/said_keys_tests "a command runs once for a conversation, and one in models.json for every request". Once for each conversation that is opened, and one that failed is run again |
| M30 | matched | A key command that fails, times out or prints nothing leaves the key unresolved and /login shows "stored key did not resolve" | providers.md:75 | ca/suite/regressions/12164-stored-command-key-auth-status, ca/oauth-selector, ca/resolve-config-value | `login_states_tests`, `chat_login_tests` |
| M31 | matched | Entering the same !command again in /login runs it again | providers.md:75 | ca/auth-storage | `login_states_tests`, `chat_login_tests` |
| M32 | matched | A stored API-key credential can carry an env object whose values win over the process environment for that provider | providers.md:90 | ca/auth-storage, ca/resolve-config-value, ca/model-registry | `auth_login_tests` |
| M33 | matched | $NAME and ${NAME} interpolate environment variables in keys and headers; $$ and $! give a literal $ and ! | models.md:45, custom-provider.md:126 | ca/resolve-config-value, ca/model-registry | `auth_login_tests`, `models_file_tests` |
| M34 | matched | Uppercase literal key and header values in auth.json and models.json stay literals | - | ca/config-value-migration, ca/suite/regressions/5661-uppercase-header-values | `models_file_tests` |
| M35 | matched | Commands in models.json run at request time and are not cached | models.md:45 | ca/model-registry | serum/models_file_tests "the key and headers are filled in for each request" |
| M36 | matched | Listing available models never runs a key command | - | ca/model-registry | `models_file_tests` |
| M37 | different | Login and logout of one provider run in order, while different providers can run at the same time | - | ca/model-runtime-credential-sync | Serum runs one credential command at a time in a chat, across all providers. See `chat_login_tests` ("one chat saves a Groq key and then removes it" and "concurrent key saves preserve each provider's last key"). The second test covers file writes only. Ordering across callers and overlapping logins remain unverified. |
| M38 | matched | A login that is saved but whose local refresh fails is reported as saved, not as a failed login | - | ca/model-runtime-credential-sync, ca/auth-login | `chat_login_tests "a key that is saved counts as saved when the search for its models is stopped"`, `first_login_tests "a first login without a model to choose says why, and what to do"` |

## Providers

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M39 | different | Provider anthropic: API key (ANTHROPIC_API_KEY), or browser sign-in with a Claude Pro/Max plan | providers.md:22 | ai/env-api-keys, ai/anthropic-oauth, ai/oauth-auth, ai/stream | needs an account; plan sign-in is absent from subscriptions.md (packages/ai/README.md, OAuth Providers); API keys work. Serum refuses a Claude plan's tokens and says to set an API key: they only work for an app posing as Claude Code |
| M40 | matched | Provider ant-ling: API key (ANT_LING_API_KEY) | providers.md:22 | ai/stream, ai/openai-completions-tool-choice | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M41 | todo | Provider openai: API key (OPENAI_API_KEY), or Sign in with ChatGPT (Go, Plus, Pro, Business) | providers.md:22, subscriptions.md:45, subscriptions.md:28 | ai/stream, ai/oauth-auth, ai/openai-chatgpt-oauth | built; the browser request and a pretended answer are checked, but nobody with a ChatGPT plan has signed in and asked a model yet |
| M42 | matched | Provider openai-codex: ChatGPT sign-in only, by browser or device code, no API key | subscriptions.md:45, subscriptions.md:28 | ai/openai-codex-oauth, ai/openai-codex-stream, ai/stream | `mcp/codex_sign_in_tests` against 20 sign-ins and renewals recorded from Pi 1.12.0 (`parity/record_codex_login.py`), `ai/codex_models_tests` against its model list, and `codex_login_tests`. OpenAI was pretended: nobody signed in with a real plan. The app ID is Pi's for now (`mcp/app_ids.blood`) |
| M43 | matched | Provider azure: API key (AZURE_OPENAI_API_KEY) plus AZURE_OPENAI_BASE_URL or AZURE_OPENAI_RESOURCE_NAME | providers.md:142 | ai/azure-openai-base-url, ai/azure-openai-completions | needs an account; formerly azure-openai-responses; Serum: `ai/azure_tests.blood` |
| M44 | matched | Provider amazon-bedrock: bearer token, AWS profile, IAM keys or the ambient AWS credential chain | providers.md:182 | ai/bedrock-credentials, ai/bedrock-models, ai/providers | needs an AWS account |
| M45 | matched | Provider baseten: API key (BASETEN_API_KEY) | providers.md:22 | ai/baseten-models, ai/stream | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M46 | matched | Provider cerebras: API key (CEREBRAS_API_KEY) | providers.md:22 | ai/stream | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M47 | matched | Provider cloudflare-ai-gateway: token (CLOUDFLARE_API_KEY) plus account ID and gateway ID | providers.md:206 | ai/providers, ai/openai-completions-empty-tools | needs an account; Serum: `ai/cloudflare_tests.blood` |
| M48 | matched | Provider cloudflare-workers-ai: token (CLOUDFLARE_API_KEY) plus account ID | providers.md:220 | ai/providers, ai/cloudflare-stream | needs an account; Serum: `ai/cloudflare_tests.blood` |
| M49 | matched | Provider deepseek: API key (DEEPSEEK_API_KEY) | providers.md:22 | ai/stream | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M50 | matched | Provider fireworks: API key (FIREWORKS_API_KEY), models split over Anthropic- and OpenAI-compatible APIs | providers.md:22 | ai/fireworks-models | ai/hosts_tests "every model", "each model"; ai/providers_tests "every key" |
| M51 | matched | Provider github-copilot: token (COPILOT_GITHUB_TOKEN) or GitHub device-code sign-in | providers.md:22, subscriptions.md:54, subscriptions.md:28 | ai/env-api-keys, ai/github-copilot-oauth, ai/stream | the token: ai/copilot_tests. The sign-in: mcp/copilot_sign_in_tests "GitHub Copilot is signed in to as pi does it, step by step" (21 sign-ins of real pi), serum/copilot_login_tests. Nobody has tried it with a real plan yet |
| M52 | matched | Provider google: API key (GEMINI_API_KEY) | providers.md:22, subscriptions.md:60 | ai/stream | ai/google_tests; ai/providers_tests "every key" |
| M53 | todo | Provider google-ai-ultra: Google account sign-in only | subscriptions.md:60, subscriptions.md:28 | ai/google-ai-ultra-oauth | needs the plan and an OAuth client Google approved for the app; not in builtinProviders() (packages/ai/README.md, OAuth Providers) |
| M54 | matched | Provider google-vertex: API key (GOOGLE_CLOUD_API_KEY), or Application Default Credentials or a service-account file | providers.md:231 | ai/google-vertex-api-key-resolution, ai/providers, ai/stream | Serum: `ai/vertex_tests.blood`; no real account tried |
| M55 | matched | Provider groq: API key (GROQ_API_KEY) | providers.md:22 | ai/stream | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M56 | matched | Provider huggingface: token (HF_TOKEN) | providers.md:22 | ai/stream | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M57 | matched | Provider kimi-coding: API key (KIMI_API_KEY) or Kimi Code device-code sign-in | providers.md:22, subscriptions.md:79, subscriptions.md:28 | ai/kimi-coding-oauth, ai/stream | `parity/reconcile_code_login.py` signs in and renews with both programs against a pretend service: same requests, same saved login, same exit codes. Nobody signed in with a real account. The app ID is Pi's for now (`mcp/app_ids.blood`) |
| M58 | matched | Provider meta: API key (META_API_KEY) or Meta device-code sign-in | providers.md:22, subscriptions.md:83, subscriptions.md:28 | ai/meta-oauth, ai/stream | The key as for other providers. The sign-in as Pi 1.12.0 does it, step by step, against a pretend Meta (`mcp/meta_sign_in_tests`, `serum/code_login_tests`). Nobody signed in with a real account. The app ID is Pi's for now (`mcp/app_ids.blood`) |
| M59 | matched | Provider minimax: API key (MINIMAX_API_KEY) | providers.md:22 | ai/stream | ai/hosts_tests "every model", "each model"; ai/providers_tests "every key" |
| M60 | matched | Provider minimax-cn: API key (MINIMAX_CN_API_KEY) | providers.md:22 | ai/cross-provider-handoff | ai/hosts_tests "every model", "each model"; ai/providers_tests "every key" |
| M61 | matched | Provider mistral: API key (MISTRAL_API_KEY) | providers.md:22 | ai/mistral-http-transport, ai/stream | needs an account; Serum: `ai/mistral_tests.blood` |
| M62 | matched | Provider moonshotai: API key (MOONSHOT_API_KEY) | providers.md:22 | ai/providers, ai/openai-completions-tool-choice | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M63 | matched | Provider moonshotai-cn: the same MOONSHOT_API_KEY against the China endpoint | providers.md:22 | ai/providers, ai/openai-completions-tool-choice | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M64 | matched | Provider nvidia: API key (NVIDIA_API_KEY) | providers.md:22 | ai/stream, ai/identity | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M65 | matched | Provider opencode (Zen, pay per use): API key (OPENCODE_API_KEY) | providers.md:22, subscriptions.md:91 | ai/zen, ai/opencode-provider-headers | ai/hosts_tests "every model", "each model"; ai/providers_tests "every key" |
| M66 | matched | Provider opencode-go (plan): the same OPENCODE_API_KEY | providers.md:22, subscriptions.md:91, subscriptions.md:28 | ai/zen, ai/openai-completions-tool-choice | ai/hosts_tests "every model", "each model"; ai/providers_tests "every key" |
| M67 | matched | Provider openrouter: API key (OPENROUTER_API_KEY), or browser sign-in that mints a permanent API key | providers.md:122, providers.md:22 | ai/openrouter-oauth, ai/stream | `openrouter_sign_in_tests`, `auth_login_tests`; not tried with a real account; needs an account |
| M68 | matched | Provider qwen-token-plan (Team): plan API key (QWEN_TOKEN_PLAN_TEAM_API_KEY) | providers.md:22, subscriptions.md:99, subscriptions.md:28 | ai/qwen-token-plan-models, ai/stream | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M69 | matched | Provider qwen-token-plan-cn (Team, China): plan API key (QWEN_TOKEN_PLAN_TEAM_CN_API_KEY) | providers.md:22, subscriptions.md:99, subscriptions.md:28 | ai/qwen-token-plan-models, ai/stream | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M70 | matched | Provider qwen-token-plan-individual: plan API key (QWEN_TOKEN_PLAN_INDIVIDUAL_API_KEY) | providers.md:22, subscriptions.md:99, subscriptions.md:28 | ai/qwen-token-plan-models, ai/stream | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M71 | matched | Provider qwen-token-plan-individual-cn: plan API key (QWEN_TOKEN_PLAN_INDIVIDUAL_CN_API_KEY) | providers.md:22, subscriptions.md:99, subscriptions.md:28 | ai/qwen-token-plan-models, ai/stream | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M72 | matched | The Qwen plan providers fall back to the shared QWEN_TOKEN_PLAN_API_KEY or QWEN_TOKEN_PLAN_CN_API_KEY, but never use the other plan's key | - | ai/qwen-token-plan-models | ai/providers_tests "every key"; fallback variables are undocumented |
| M73 | todo | Provider radius: API key (RADIUS_API_KEY) or sign-in by browser or device code | providers.md:108, providers.md:22 | ai/radius-oauth, ai/radius-provider, ca/radius | The API key works. The sign-in needs an account |
| M74 | matched | Provider together: API key (TOGETHER_API_KEY) | providers.md:22 | ai/together-models, ai/stream | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M75 | matched | Provider typesafe (decision models only): API key (TYPESAFE_API_KEY) | providers.md:22, models.md:158 | ai/classifier-models, ai/typesafe-system-one | `ai/media_tests`, `media_models_tests` |
| M76 | matched | Provider vercel-ai-gateway: API key (AI_GATEWAY_API_KEY) | providers.md:22 | ai/stream | needs an account; side by side with pi, 3,376 requests to 744 models; a varied 52 in routers_tests.blood |
| M77 | matched | Provider xai: API key (XAI_API_KEY) or SuperGrok/X Premium device-code sign-in | providers.md:22, subscriptions.md:87, subscriptions.md:28 | ai/xai-oauth, ai/xai-responses, ai/stream | `code_sign_in_tests` and `code_login_tests` have Pi's cases, with a pretend xAI: its address can't be changed, so the two programs weren't run side by side here. Nobody signed in with a real account. The app ID is Pi's for now (`mcp/app_ids.blood`) |
| M78 | matched | Provider xiaomi: pay-per-use API key (XIAOMI_API_KEY) | providers.md:22 | ai/xiaomi-models, ai/stream | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M79 | matched | Provider xiaomi-token-plan-ams: plan API key (XIAOMI_TOKEN_PLAN_AMS_API_KEY) | providers.md:22, subscriptions.md:110, subscriptions.md:28 | ai/xiaomi-models, ai/stream | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M80 | matched | Provider xiaomi-token-plan-cn: plan API key (XIAOMI_TOKEN_PLAN_CN_API_KEY) | providers.md:22, subscriptions.md:110, subscriptions.md:28 | ai/xiaomi-models, ai/stream | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M81 | matched | Provider xiaomi-token-plan-sgp: plan API key (XIAOMI_TOKEN_PLAN_SGP_API_KEY) | providers.md:22, subscriptions.md:110, subscriptions.md:28 | ai/xiaomi-models, ai/stream | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M82 | matched | Provider zai (GLM Coding Plan, global): API key (ZAI_API_KEY) | providers.md:22, subscriptions.md:95, subscriptions.md:28 | ai/zai-coding-plan-models, ai/stream | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M83 | matched | Provider zai-coding-cn (GLM Coding Plan, China): API key (ZAI_CODING_CN_API_KEY) | providers.md:22, subscriptions.md:95, subscriptions.md:28 | ai/env-api-keys, ai/zai-coding-plan-models | ai/providers_tests "lists, prices, levels and host settings" and "every key" |
| M84 | different | Provider faux: in-memory provider with scripted replies, paced streaming, simulated cache and usage; no auth | - | ai/faux-provider, ai/providers | Serum is a program, not a TypeScript library. Serum's own tests use a pretend server |

## Provider specifics

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M85 | different | Anthropic: ANTHROPIC_OAUTH_TOKEN is used as an API credential and takes precedence over ANTHROPIC_API_KEY | providers.md:22 | ai/env-api-keys, ai/anthropic-auth-token, ai/providers | keys and other tokens there work, in pi's order. Serum refuses a Claude plan's tokens and says to set an API key: they only work for an app posing as Claude Code, unless a later variable has a key |
| M86 | matched | Anthropic: ANTHROPIC_AUTH_TOKEN is sent as a bearer Authorization header | providers.md:22 | ai/anthropic-auth-token, ai/providers | run_model_tests.blood |
| M87 | matched | Anthropic: with no key set, workload identity federation exchanges an identity token file for short-lived tokens and refreshes them | providers.md:22 | ai/anthropic-federation, ai/anthropic-federation-sdk | ai/workload_tests (real pi against a stand-in for Anthropic), serum/run_model_tests "keys: …", "workload identity: …"; Anthropic itself wasn't asked |
| M88 | matched | Anthropic: federation passes ANTHROPIC_SERVICE_ACCOUNT_ID and ANTHROPIC_WORKSPACE_ID through when set | providers.md:22 | ai/anthropic-federation | ai/workload_tests "workload identity: what Anthropic is asked and sent is pi's" |
| M89 | different | Anthropic: with a Claude subscription, tools are sent under Claude Code names and mapped back; this can be turned off | - | ai/anthropic-claude-code-tool-names, ai/anthropic-tool-name-normalization | Serum refuses a Claude plan's tokens and says to set an API key: they only work for an app posing as Claude Code |
| M90 | different | Anthropic: Pi warns once that subscription auth may bill extra usage, unless the warning is disabled | - | ca/interactive-mode-anthropic-warning | nothing to warn about. Serum refuses a Claude plan's tokens and says to set an API key: they only work for an app posing as Claude Code |
| M91 | matched | Radius: a resumed session's model wins, then the saved choice, then the account's recommended model, then the built-in default | providers.md:108 | ca/radius, ca/model-resolver, ai/radius-provider | serum/radius_gateways_tests "a run starts with the saved model, then the one that is recommended, then the usual one", first_login_tests; real pi side by side |
| M92 | matched | Radius: the model list is cached for offline use but the recommendation is not | providers.md:108 | ai/radius-provider, ca/radius | serum/radius_gateways_tests "everyone's models are there before the gateway was asked", "trouble keeps the last list" |
| M93 | matched | Radius: custom gateways are configured in models.json with oauth "radius" and need a baseUrl; their catalogs stay separate from the public one | providers.md:108, models-configuration.md:9 | ca/radius, ai/radius-provider | serum/radius_gateways_tests "gateways of one's own have lists of their own", models_file_tests |
| M94 | matched | Radius: a credential for one gateway is never sent to another gateway | - | ai/radius-oauth, ai/radius-provider | serum/radius_gateways_tests "a key never goes to another one" |
| M95 | matched | Radius: pi auth login configures the Radius MCP server once and leaves other MCP servers alone | providers.md:108 | ca/auth-login | serum/radius_mcp_tests |
| M96 | matched | Radius: decision and image models enabled for the organization load from the gateway | models.md:243 | ai/radius-provider | serum/radius_gateways_tests "models that decide or draw come from the gateway, too". Against a made-up gateway |
| M97 | matched | Radius: Pi warns when a model switches from membership to pay-as-you-go, and the footer shows the current billing | - | ca/radius, ca/footer-width | `parity/reconcile_radius.py` compares five replies in each chat, with and without an extension listener. The terminal warns once when a plan runs out. A plan reply followed by `/new` and a paid reply on the same model starts fresh without a warning. An RPC client gets the warning as a `notify`, as in Pi. `radius_billing_tests` covers that, failed requests, model changes and a client's `new_session`. |
| M98 | matched | OpenRouter: with a key, only the chat models that key may use are listed, with the key's limits and prices | providers.md:122 | ai/openrouter-user-models, ca/remote-catalog-provider | `openrouter_key_tests.blood` in `packages/ai` and `packages/serum`, side by side with pi 1.12.0 |
| M99 | matched | OpenRouter: all models are listed when /models/user rejects the key or does not exist | providers.md:122 | ai/openrouter-user-models | serum/openrouter_key_tests "openrouter: everything is listed when nobody has a list for the key, and trouble keeps the last one", side by side with pi 1.12.0 |
| M100 | different | OpenRouter: the personal list refreshes at interactive startup, on /model, after /login and on pi update --models, and is reused offline, in -p and in RPC | providers.md:122 | ca/remote-catalog-provider | Asked for when it's four hours old, as every other list, and not at each start or `/model`; a run and RPC ask too. See CLONE-MAP. serum/openrouter_key_tests, serum/update_tests "update: --models gets every list again, and only those" |
| M101 | matched | OpenRouter: a regional endpoint is chosen by setting its baseUrl in models.json | providers.md:122 | ca/model-registry | serum/models_file_tests "a file changes a known provider's models"; as in pi, the test is of any provider's baseUrl |
| M102 | matched | Azure: root URLs under ai.azure.com, cognitiveservices.azure.com and openai.azure.com are normalized to /openai/v1 | providers.md:142 | ai/azure-openai-base-url | Serum: `ai/azure_tests.blood` |
| M103 | matched | Azure: serves OpenAI models over Responses and Foundry models over Chat Completions | providers.md:142 | ai/azure-openai-completions | Serum: `ai/azure_tests.blood` |
| M104 | matched | Azure: AZURE_OPENAI_DEPLOYMENT_NAME_MAP maps model IDs to deployment names; otherwise the ID is the deployment name | providers.md:142 | ai/azure-openai-completions | Serum: `ai/azure_tests.blood` |
| M105 | matched | Azure: AZURE_OPENAI_API_VERSION overrides the API version (default v1) | providers.md:142 | - | Serum: `ai/azure_tests.blood` |
| M106 | matched | Azure: unlisted Foundry models can be added in models.json; AZURE_OPENAI_BASE_URL and RESOURCE_NAME win over its baseUrl | providers.md:142 | - | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`: the unlisted model is asked at the address of models.json, and the address of the environment wins. Serum refuses one of the environment without TLS. The name of the resource: ai/azure_tests "an address of the environment goes before the resource's name, and both before the model's own" |
| M107 | matched | Azure: Responses requests disable server-side storage | - | ai/azure-openai-base-url | Serum: `ai/azure_tests.blood` |
| M108 | matched | Bedrock: region comes from AWS_REGION or AWS_DEFAULT_REGION, the profile, or the inference-profile ARN | providers.md:182 | ai/bedrock-endpoint-resolution | - |
| M109 | matched | Bedrock: a configured profile wins over ambient access keys | - | ai/bedrock-credentials | serum/bedrock_login_tests "a saved token, profile or existing login is what the next prompt uses"; 12 setups with pi and Amazon's library |
| M110 | matched | Bedrock: ECS task credentials and IRSA web-identity tokens work through the standard AWS variables | providers.md:182 | - | needs AWS |
| M111 | matched | Bedrock: profile credentials resolve through a configured HTTP proxy | - | ai/bedrock-proxy-credentials | `aws_tests.blood`, `fetch_tests.blood`: the profile's sign-in goes by the proxy, and the keys of a container never do |
| M112 | matched | Bedrock: caller headers are added to requests except reserved ones | - | ai/bedrock-custom-headers | - |
| M113 | matched | Bedrock: failures record status, error code and request ID as a diagnostic | - | ai/bedrock-error-metadata | ai/bedrock_tests "a failure keeps Amazon's status, code and request ID"; 29 answers with pi and Amazon's library |
| M114 | different | Bedrock: a custom fetch is rejected | - | ai/fetch-option | Serum is a program, not a TypeScript library. No HTTP client can be passed in |
| M115 | matched | Cloudflare: account and gateway IDs come from the environment or the credential's env object | providers.md:206, providers.md:220 | ai/providers, ai/cloudflare-stream, ca/model-runtime-cloudflare-compat | `azure_cloudflare_tests.blood`: 51 requests that pi 1.12.0 sent with the same files and variables |
| M116 | matched | Cloudflare AI Gateway: upstream access can use an Authorization header set in models.json | providers.md:206 | ai/openai-completions-empty-tools | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`: with and without the header, and the gateway's own key beside it |
| M117 | different | Cloudflare: requests can go through a Workers AI binding's fetch instead of the network | - | ai/cloudflare-ai-binding | Serum is a program, not a TypeScript library. It runs inside a Cloudflare Worker, and Serum doesn't |
| M118 | matched | Vertex: ADC needs GOOGLE_CLOUD_PROJECT (or GCLOUD_PROJECT) and GOOGLE_CLOUD_LOCATION | providers.md:231 | ai/providers, ai/google-vertex-api-key-resolution | Serum: `serum/run_model_tests.blood` |
| M119 | matched | Vertex: GOOGLE_APPLICATION_CREDENTIALS selects a service-account key file | providers.md:231 | - | Serum: `ai/vertex_tests.blood`; no real account tried |
| M120 | matched | OpenAI: a ChatGPT sign-in hides decision models and links to ChatGPT usage when a plan limit is hit | subscriptions.md:45, models.md:158 | ai/classifier-models, ai/openai-responses-usage-limit | `packages/serum/chatgpt_login_tests.blood`; the link: `packages/ai/retry_tests.blood` |
| M121 | matched | OpenAI: request fields the ChatGPT sign-in rejects are left out | - | ai/openai-responses-chatgpt-sign-in | side by side with pi, 36,000 random cases; a varied 214 in responses_tests.blood |
| M122 | matched | GitHub Copilot: sign-in asks for an optional GitHub Enterprise domain | subscriptions.md:54 | ai/oauth-auth | serum/copilot_login_tests "GitHub Copilot asks whose GitHub it is, and the login is saved as pi saves it", "the chat asks whose GitHub it is, and shows the code" |
| M123 | matched | GitHub Copilot: the model list follows the models the account's plan enables | subscriptions.md:54, models.md:158 | ai/github-copilot-oauth, ca/model-registry | serum/copilot_login_tests "only the models that the plan has are offered", "a login of GitHub Copilot is renewed with the models of the plan, as in pi" |
| M124 | matched | GitHub Copilot: login enables unconfigured, tool-capable models in the account's policy | - | ai/github-copilot-oauth | mcp/copilot_sign_in_tests "GitHub Copilot is signed in to as pi does it, step by step": which ones are turned on, and how it waits when GitHub is busy |
| M125 | todo | Google AI Ultra: five Gemini models are offered: Helium, Hydrogen, Neon, Carbon and 3.5 Flash-Lite | subscriptions.md:60 | - | needs the plan |
| M126 | todo | Google AI Ultra: when the monthly allowance is used up Pi stops without retrying and shows Google's message and reset time | subscriptions.md:60 | ai/google-interactions-errors | - |
| M127 | todo | Google AI Ultra: sign-in ends after 7 days and Pi asks for /login again | subscriptions.md:60 | ai/google-ai-ultra-oauth, ai/google-interactions-errors | - |
| M128 | todo | Google AI Ultra: sign-in shows that Unpaid Services terms apply | subscriptions.md:60 | ai/google-ai-ultra-oauth | - |
| M129 | matched | Meta: the sign-in mints a Model API key and Pi asks to sign in again when it ends | subscriptions.md:83 | ai/meta-oauth | `mcp/meta_sign_in_tests`: 47 sign-ins and 5 renewals as Pi 1.12.0 does them, against a pretend Meta. `serum/code_login_tests` has the renewal and what Serum says when the sign-in is over |
| M130 | matched | OpenCode: requests carry a session header from the session ID | - | ai/opencode-provider-headers, ai/identity, ca/sdk-client-identity | ai/hosts_tests "each model", "a one-off request names no session" |
| M131 | matched | xAI: every built-in model uses the Responses API with encrypted reasoning | - | ai/xai-responses | side by side with pi, 36,000 random cases; a varied 214 in responses_tests.blood |
| M132 | matched | Moonshot, Kimi K3 and Kimi Coding models carry official or API-equivalent prices | - | ai/providers | ai/providers_tests "lists, prices, levels and host settings" |
| M133 | matched | Requests identify pi in User-Agent and attribution headers; configured headers win | - | ai/identity, ai/bedrock-user-agent, ca/pi-user-agent, ca/sdk-client-identity | `client_identity_tests.blood`: the headers that pi 1.12.0 sent with 72 `models.json` files, with Serum's name. Bedrock gets the same user agent as the others |
| M134 | matched | Provider requests honour HTTP_PROXY, HTTPS_PROXY and NO_PROXY and reject SOCKS and PAC proxies | - | ai/node-http-proxy, ca/http-dispatcher | `proxy_tests.blood`: 69 addresses and environments that pi 1.12.0 was run with, and a tunnel through a proxy |
| M135 | different | Radius: an easter-egg animation morphs the pi logo into the Radius logo and offers sign-up only when asked | - | ca/easter-egg-radius | Nobody sees it in Pi 1.12.0: `RADIUS_INTRO_ENABLED` is `false`, so it plays neither at the start nor for `/radius`. Typed into both programs, `/radius` goes to the model as a message. Serum doesn't have the animation. See CLONE-MAP |

## Model selection

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M136 | matched | /model searches the models whose providers have usable authentication | models.md:27, models.md:270 | ca/model-selector, ca/model-search, ca/model-registry | Pi 1.12.0 and Serum side by side, `parity/reconcile_basics.py`: a model whose key isn't set is left out, and is there once it is. serum/model_switch_tests "models: one whose key is gone is left out" |
| M137 | matched | Ctrl+S in /model saves the highlighted model as the default for new sessions; a plain selection does not | models.md:27 | ca/model-selector, ca/suite/agent-session-model-extension | As T113: serum/model_selector_tests "model defaults change as a pair and preserve other settings" |
| M138 | matched | /thinking selects the thinking level, limited to levels the model supports; Ctrl+S saves the startup level | models.md:27 | ca/thinking-selector, ca/suite/agent-session-model-extension | As T4 and T115: serum/checked_picker_tests "thinking keeps the current check apart from selection and default", "thinking accepts a level by name, persists only on save and rejects unknown levels" |
| M139 | matched | Unsupported thinking levels are clamped to a supported one | models.md:128 | ca/suite/agent-session-model-extension, ai/sampling-options | serum/catalog_tests "effort" |
| M140 | matched | Thinking levels are off, minimal, low, medium, high, xhigh and max; xhigh and max are offered only by models that opt in | models.md:114 | ai/supports-xhigh, ai/max-thinking, ca/max-thinking | ai/compat_tests "compat: hosts, levels" |
| M141 | matched | Ctrl+P cycles through available models | models.md:27 | ca/suite/agent-session-model-extension | serum/model_switch_tests "the next one and the one before"; serum/terminal_chat "model keys queue changes without consuming the draft"; built PTY |
| M142 | matched | /scoped-models picks which models the cycle uses and in what order, and saves it | models.md:27 | ca/scoped-models-selector, ca/suite/regressions/3217-scoped-model-order | Pi 1.12.0 selector and Serum produced the same toggle, reorder and save lists; serum/terminal_scope tests; built PTY saved enabledModels |
| M143 | matched | Scoped models that are unavailable are shown and can be removed | - | ca/suite/regressions/6949-unavailable-scoped-model, ca/interactive-mode-model-scope, ca/model-scope-session-replacement | As T247: serum/scope_missing_tests |
| M144 | matched | /scoped-models shows cached models at once and updates after a background refresh | - | ca/suite/regressions/7153-scoped-models-refresh | serum/background_lists_tests "/scoped-models takes newer models in place, and keeps what the user changed"; serum/terminal_chat_tests "chat: Ctrl+C stops loading the list of models" |
| M145 | matched | Model and thinking changes are recorded in the session and restored on resume without changing defaults | models.md:27 | ca/session-manager/build-context, ca/suite/agent-session-model-extension, ca/suite/regressions/11451-thinking-level-after-tree-navigation | serum/model_switch_tests "the next prompt goes to the model that was set, and the session remembers it" |
| M146 | matched | If the session's model is gone, Pi falls back to another and says so | - | ca/model-fallback-diagnostic | serum/model_scope_tests "when a conversation's model is gone, another one goes on with it, and says so" |
| M147 | matched | --model accepts provider/id, fuzzy patterns and a :thinking suffix, and reports ambiguous matches | - | ca/model-resolver | serum/model_choice_tests |
| M148 | matched | --model and --provider accept a custom model ID the catalog does not list | - | ca/model-resolver | serum/run_model_tests |
| M149 | matched | /model search shows name and label next to the ID and ranks better matches first | custom-provider.md:145 | ca/model-search, ca/model-selector, ca/suite/regressions/7209-model-selector-filter-resets-selection | As T245: serum/model_selector_tests "model browsing keeps current and default markers and finds labels and distinct names", "model selector ranks close matches and keeps the better word match" |
| M150 | matched | A model's rank lowers it below similar matches from any provider in search, --list-models and fuzzy --model | custom-provider.md:145 | ca/model-selector, ca/scoped-models-selector, ca/llama-model-kind | `model_ranks_tests.blood`: an extension and `models.json` given to pi 1.12.0 and Serum alike; `model_choice_tests.blood`, `model_selector_tests.blood` and `picker_rank_tests.blood` for `--model` and the search |

## Model catalog

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M151 | different | Pi ships a bundled model catalog and overlays newer catalog data from pi.dev | models.md:5 | ca/remote-catalog-provider, ca/model-catalog-protocol, ai/catalog-import-boundary | Serum has no catalog built in (M158) and doesn't ask pi.dev, which serves Pi's own by Pi's version. It reads models.dev and the providers themselves, and keeps what they said. So the first start needs the network |
| M152 | matched | Cached catalog data stays available offline | models.md:5 | ca/models-store, ca/remote-catalog-provider, ai/models-runtime | serum/catalog_tests "a refreshed list is saved" |
| M153 | matched | pi update --models forces a catalog refresh | models.md:5 | ca/package-command-paths | serum/update_tests "update: --models gets every list again, and only those", side by side with pi 1.12.0 |
| M154 | matched | Catalog refresh uses ETags, a freshness window, and keeps the old list after a transient failure | - | ca/remote-catalog-provider | serum/provider_catalog_tests "a provider's list is fetched", "a host in trouble"; LiteLLM has no ETags |
| M155 | matched | A catalog refresh runs in the background, is shared by concurrent callers and can be cancelled | - | ca/model-catalog-refresh, ca/suite/regressions/7301-stalled-availability-refresh, ca/suite/regressions/7443-model-command-cached-match | serum/background_lists_tests "a chat fetches old lists in the background, and only those", "a chat starts with old lists, and asks when they don't have the model", "two searches for models are one only when they'd find the same"; ai/shared_work_tests |
| M156 | matched | /model names each catalog that failed to refresh | - | ca/model-selector | As T246: serum/model_selector_tests "refresh follows the browsed model through inserts and falls back to current when removed" |
| M157 | matched | Catalog model types Pi does not know are dropped instead of failing the refresh | - | ai/model-types, ca/remote-catalog-provider | ai/litellm_models_tests "only chat models" |
| M158 | different | The build generates the catalog from provider data with prices, limits and thinking levels, and rejects invalid data | - | ai/model-data-validation, ai/model-catalog-types, ai/image-model-data, ai/claude-model-generation, ai/fireworks-model-generation, ai/google-model-generation, ai/opencode-model-generation, ai/openrouter-reasoning-options, ai/reasoning-options | Serum has no catalog built in. It reads models.dev's list and corrects it as pi's build does; ai/providers_tests "lists, prices" |

## Local endpoints

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M159 | matched | A models.json entry connects Ollama, LM Studio, vLLM, SGLang or any OpenAI-, Anthropic- or Google-compatible server | models.md:45, models.md:37, models.md:5 | ca/model-registry, ai/stream | serum/models_file_tests "a new provider has the models it names", "only an address of the user's own" |
| M160 | matched | Setting only baseUrl on a built-in provider routes it through a proxy and keeps its models and auth | models.md:45 | ca/model-registry | serum/models_file_tests "a file changes a known provider's models" |
| M161 | matched | Opening /model reloads models.json without a restart | models.md:45 | ca/suite/regressions/6999-models-json-hot-reload, ca/model-registry | Pi 1.12.0 and Serum side by side, `parity/reconcile_basics.py`: models that came and went while the chat was open |
| M162 | matched | A broken models.json is reported once as a warning in every mode and does not stop Pi | - | ca/models-json-error-diagnostic | Pi 1.12.0 and Serum side by side, `parity/reconcile_basics.py`: print, JSON, RPC and the list. In the chat of both, looked at by hand, once too. serum/models_file_tests "a broken models.json is told of once, whether there's a model or not" |
| M163 | matched | Custom models stay hidden from /model until their credentials resolve | models.md:270 | ca/model-registry | serum/models_file_tests "a provider is there when its key can be", "a provider without a key is no mistake" |
| M164 | matched | If a compatible server rejects a request, the api type and compat fields in models.json adjust the request | models.md:282, models-configuration.md:216 | ca/model-registry, ai/compat-schema | Pi 1.12.0 and Serum side by side, `parity/reconcile_basics.py`: 18 settings of `api` and `compat`, the same requests. ai/compat_tests |

## Models.json

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M165 | matched | models.json accepts "$schema" for editor validation, and the published schema agrees with the loader | models-configuration.md:9, models.md:45 | ca/config-schemas | `models_file_tests` |
| M166 | matched | An unknown provider ID adds a provider, which needs baseUrl and an api at provider or model level | models-configuration.md:9 | ca/model-registry | `models_file_tests` |
| M167 | matched | Provider field name sets the display name | models-configuration.md:9 | ca/model-registry | `auth_login_tests` |
| M168 | matched | Provider field baseUrl also applies to the provider's built-in models | models-configuration.md:9 | ca/model-registry | `models_file_tests` |
| M169 | matched | Provider field apiKey takes a literal, $NAME interpolation or !command | models-configuration.md:9 | ca/model-registry | `models_file_tests` |
| M170 | matched | Provider field api sets the wire protocol of chat models only | models-configuration.md:9 | ca/model-registry, ca/model-runtime-classifiers | `models_file_tests` |
| M171 | matched | Provider field headers adds request headers resolved like apiKey | models-configuration.md:9 | ca/model-registry | `models_file_tests` |
| M172 | matched | Provider field authHeader (default false) sends the key as Authorization: Bearer | models-configuration.md:9 | ca/model-registry, ca/model-runtime-auth-options | `models_file_tests` |
| M173 | matched | Provider field compat applies to all models; model-level compat wins per field | models-configuration.md:9, models-configuration.md:216 | ca/model-registry | `models_file_tests` |
| M174 | matched | A models entry replaces the model of the same type and ID and is otherwise added | models-configuration.md:28, models.md:45 | ca/model-registry, ca/model-runtime-classifiers | `models_file_tests` |
| M175 | matched | An entry's type is "chat" by default, or "image" or "classifier"; types may share an ID | models-configuration.md:28, models.md:207 | ca/model-runtime-classifiers, ca/model-runtime-images, ai/model-types | `media_models_tests`: 400 files as real pi |
| M176 | matched | Image and decision entries need their own api unless they replace a model whose api they keep | models-configuration.md:28, models.md:207 | ca/model-runtime-classifiers | `media_models_tests`: 400 files as real pi |
| M177 | matched | An entry using a built-in API of another model type is rejected | models-configuration.md:28, models.md:207, custom-provider.md:19 | ca/model-runtime-classifiers, ca/model-runtime-images | `media_models_tests`: 400 files as real pi |
| M178 | matched | Chat field id is required; name, api, baseUrl and headers override the provider's per model | models-configuration.md:34 | ca/model-registry | `models_file_tests` |
| M179 | matched | Chat field input lists text and image support and defaults to text | models-configuration.md:34 | - | `models_file_tests` |
| M180 | matched | Chat field cost sets USD prices per million input, output, cache-read and cache-write tokens | models-configuration.md:34 | ca/model-registry, ai/models-runtime | `models_file_tests`; no cost is unknown, not free |
| M181 | matched | Chat field cost.imageOutput prices image output tokens separately from text output | models-configuration.md:34 | ai/models-runtime | `models_file_tests`, `media_tests` |
| M182 | matched | Chat field cost.tiers switches the whole request to the highest tier whose input threshold is exceeded | models-configuration.md:34 | ai/models-runtime, ai/model-cost-tiers, ai/azure-models | `models_file_tests`, `claude_fallback_tests` |
| M183 | matched | Chat field reasoning (default false) marks thinking support | models-configuration.md:34 | ca/model-registry | `models_file_tests` |
| M184 | matched | Chat field thinkingLevelMap sends a string for a level, hides a level set to null and enables xhigh and max | models-configuration.md:34, models.md:114 | ca/model-registry, ai/max-thinking | `models_file_tests` |
| M185 | matched | Chat field promptCache gives the short and long cache lifetimes in seconds; tiers without one are never warmed | models-configuration.md:34, models.md:81, custom-provider.md:145 | ca/model-registry, ca/cache-warmer | Serum: `models_file_tests.blood`, and `cache_warming_tests.blood` for models without one |
| M186 | matched | Chat field contextWindow defaults to 128000 and maxTokens to 16384; both must be positive | models-configuration.md:34 | ca/config-schemas | `models_file_tests` |
| M187 | matched | Chat field samplingParams adds free-form body fields on OpenAI-compatible APIs and is ignored elsewhere | models-configuration.md:34, models.md:128 | ai/sampling-options, ca/model-registry | `model_settings_tests` |
| M188 | matched | Chat field samplingParamsByThinkingLevel overrides samplingParams per Pi level; request-level values win over both | models-configuration.md:34, models.md:128 | ai/sampling-options | `model_settings_tests` |
| M189 | matched | Image model entries declare output modalities, which default to image and must include it | models-configuration.md:67 | ca/model-runtime-images, ai/model-data-validation | `media_models_tests`: 400 files as real pi |
| M190 | matched | Classifier entries require contextWindow and accept System One compat fields | models-configuration.md:93 | ca/model-runtime-classifiers, ai/model-data-validation | `media_models_tests`: 400 files as real pi |
| M191 | matched | modelOverrides changes a built-in or extension chat model, merging object fields; unknown IDs are ignored | models-configuration.md:120, models.md:45, models.md:207 | ca/model-registry | `models_file_tests` |
| M192 | matched | imageModelOverrides changes image models without touching a chat model of the same ID | models-configuration.md:151, models.md:207 | ca/model-runtime-images | `media_models_tests`: 400 files as real pi |
| M193 | matched | classifierModelOverrides changes decision models, including headers, limits and compat | models-configuration.md:175, models.md:207 | ca/model-runtime-classifiers | `media_models_tests`: 400 files as real pi |
| M194 | matched | inputLimits.images.resize sets maximum width, height, encoded bytes and JPEG quality for new images (default 2000x2000, 4.5 MiB, 80) | models-configuration.md:200, models.md:81 | ca/model-registry, ca/image-resize-callers, ca/suite/agent-session-tool-result-images, ai/providers | `models_file_tests`, `tools/image_tests` |
| M195 | matched | Images are encoded once; switching models does not rewrite images already in history | models.md:81 | - | `tools/image_tests` |
| M196 | matched | inputLimits.maxRequestBytes, images.maxPerMessage and images.maxPerRequest are accepted but chat history is not rewritten for them | models-configuration.md:200, models.md:81 | ai/providers, ca/config-schemas | `models_file_tests` |

## Compat openai-completions

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M197 | matched | supportsStore controls whether the store field is sent (auto-detected from the URL) | models-configuration.md:220 | - | ai/compat_tests "compat: hosts, levels"; ai/routers_tests "completions: requests, events and replies" |
| M198 | matched | supportsDeveloperRole sends system messages of reasoning models as developer (default only for api.openai.com) | models-configuration.md:220 | ai/openai-completions-tool-choice | ai/compat_tests "compat: hosts, levels"; ai/routers_tests "completions: requests, events and replies" |
| M199 | matched | supportsReasoningEffort controls whether reasoning_effort is sent | models-configuration.md:220 | ai/openai-completions-tool-choice | ai/compat_tests "compat: hosts, levels"; ai/routers_tests "completions: requests, events and replies" |
| M200 | matched | supportsUsageInStreaming (default true) asks for token usage in the stream | models-configuration.md:220 | - | ai/litellm_tests "a server that can't count while it streams" |
| M201 | matched | supportsFinishReason false lets Pi infer stop or toolUse when the stream ends without a finish reason | models-configuration.md:220 | ai/openai-completions-tool-choice, ca/model-registry | ai/routers_tests "completions: requests, events and replies" |
| M202 | matched | maxTokensField chooses max_tokens or max_completion_tokens | models-configuration.md:220 | ai/openai-completions-tool-choice | ai/compat_tests "compat: hosts, levels"; ai/routers_tests "completions: requests, events and replies" |
| M203 | matched | requiresToolResultName adds the name field to tool results | models-configuration.md:220 | - | ai/routers_tests "completions: requests, events and replies" |
| M204 | matched | requiresAssistantAfterToolResult inserts an assistant message between tool results and a user message | models-configuration.md:220 | ai/openai-completions-non-null-assistant-content | ai/routers_tests "completions: requests, events and replies" |
| M205 | matched | requiresNonNullAssistantContent sends "" instead of null for tool-call-only replies | models-configuration.md:220 | ai/openai-completions-non-null-assistant-content | ai/routers_tests "completions: requests, events and replies" |
| M206 | matched | requiresToolsWithToolHistory sends an empty tools list when history has tool calls | models-configuration.md:220 | ai/openai-completions-empty-tools | ai/litellm_tests "declared tools become function tools" |
| M207 | matched | requiresThinkingAsText replays thinking as delimited text | models-configuration.md:220 | ai/openai-completions-thinking-as-text | ai/routers_tests "completions: requests, events and replies" |
| M208 | matched | requiresReasoningContentOnAssistantMessages adds empty reasoning_content to replayed replies | models-configuration.md:220 | ai/openai-completions-tool-choice | ai/compat_tests "compat: hosts, levels"; ai/routers_tests "completions: requests, events and replies" |
| M209 | matched | thinkingFormat selects how thinking is requested: openai, openrouter, deepseek, ant-ling, together, baseten, zai, qwen, qwen-chat-template, chat-template or string-thinking | models-configuration.md:220 | ai/openai-completions-tool-choice, ai/together-models, ai/baseten-models, ai/qwen-token-plan-models, ai/openrouter-reasoning-options | ai/compat_tests "compat: hosts, levels"; serum/models_file_tests "a switch of compat" for ant-ling, which pi treats as deepseek |
| M210 | matched | chatTemplateKwargs sends custom chat_template_kwargs with $var thinking.enabled, thinking.effort or thinking.budget | models-configuration.md:220 | ai/openai-completions-tool-choice, ai/openai-completions-thinking-token-budget | ai/compat_tests "compat: hosts, levels" |
| M211 | matched | chatTemplateArgs sends chat_template_args for the baseten format | models-configuration.md:220 | ai/baseten-models | ai/compat_tests "compat: hosts, levels" |
| M212 | matched | openRouterRouting sends OpenRouter provider routing preferences | models-configuration.md:220 | ca/model-registry | 165 requests of pi's, `packages/ai/cache_tests.blood` |
| M213 | matched | vercelGatewayRouting sends Vercel gateway routing preferences | models-configuration.md:220 | - | 165 requests of pi's, `packages/ai/cache_tests.blood` |
| M214 | matched | zaiToolStream streams tool-call deltas on z.ai | models-configuration.md:220 | ai/openai-completions-tool-choice | ai/compat_tests "tool_stream goes out only with tools" |
| M215 | matched | thinkingTokenBudgetField caps reasoning tokens with the vLLM, Qwen/SGLang or llama.cpp field name | models-configuration.md:220 | ai/openai-completions-thinking-token-budget | ai/compat_tests "compat: hosts, levels" |
| M216 | matched | supportsThinkingTokenBudget is an alias for the vLLM budget field | models-configuration.md:220 | ai/openai-completions-thinking-token-budget | serum/models_file_tests "a switch of compat" |
| M217 | matched | supportsOpenAIGrammarTools sends Lark or regex grammar tools; otherwise they become function tools | models-configuration.md:220 | ai/constrained-sampling | 6700 conversations of pi's, `packages/ai/grammar_tests.blood` |
| M218 | matched | supportsMidConvoSystemMessages sends later system messages in place; otherwise they fold into the first one | models-configuration.md:220 | ai/transcript-tool-changes, ai/providers | ai/routers_tests "completions: requests, events and replies"; ai/transcript_tests "a host that takes later system messages" |
| M219 | matched | supportsMidConvoToolAdditions lets later system messages introduce tools | models-configuration.md:220 | ai/transcript-tool-changes | ai/transcript_tests "a host that takes tools in messages" |
| M220 | matched | supportsStrictMode (default false) sends the strict field on tools | models-configuration.md:220 | ai/openai-completions-tool-choice, ai/cache-retention | ai/compat_tests "compat: hosts, levels"; ai/routers_tests "completions: requests, events and replies" |
| M221 | matched | cacheControlFormat "anthropic" puts cache markers on the system prompt, last tool and last message text | models-configuration.md:220 | ai/openai-completions-cache-control-format | ai/routers_tests "completions: requests, events and replies" |
| M222 | matched | sendSessionAffinityHeaders sends session-affinity headers (default only for OpenRouter) | models-configuration.md:220 | ai/openai-completions-prompt-cache | side by side with pi, 1,063 requests to 224 models; a varied 137 in hosts_tests.blood |
| M223 | matched | sessionAffinityFormat picks the openai, openai-nosession or openrouter header set | models-configuration.md:220 | ai/openai-completions-prompt-cache | side by side with pi, 13,500 random cases; a varied 65 in routers_tests.blood |
| M224 | matched | promptCacheKeyMode auto, enabled or disabled controls prompt_cache_key | models-configuration.md:220 | ai/openai-completions-prompt-cache, ca/model-registry | 165 requests of pi's, `packages/ai/cache_tests.blood` |
| M225 | matched | supportsLongCacheRetention controls whether long cache retention is requested | models-configuration.md:220 | ai/openai-completions-prompt-cache, ai/cache-retention | 165 requests of pi's, `packages/ai/cache_tests.blood` |
| M226 | matched | vllmPriority sends a vLLM scheduler priority | models-configuration.md:220 | ai/openai-completions-vllm-priority | 165 requests of pi's, `packages/ai/cache_tests.blood` |

## Compat openai-responses

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M227 | matched | supportsDeveloperRole (default true) uses the developer role instead of system | models-configuration.md:255 | - | side by side with pi, 36,000 random cases; a varied 214 in responses_tests.blood |
| M228 | matched | supportsMidConvoSystemMessages (default false) sends later system messages in place | models-configuration.md:255 | ai/transcript-tool-changes | 5400 conversations of pi's, `packages/ai/later_changes_tests.blood` |
| M229 | matched | sessionAffinityFormat picks the openai, openai-nosession or openrouter header set | models-configuration.md:255 | ai/openai-responses-compat | side by side with pi, 36,000 random cases; a varied 214 in responses_tests.blood |
| M230 | matched | promptCacheKeyMode disabled leaves out prompt_cache_key | models-configuration.md:255 | ai/openai-responses-prompt-cache | side by side with pi, 36,000 random cases; a varied 214 in responses_tests.blood |
| M231 | matched | supportsLongCacheRetention requests a 30m TTL on GPT-5.6 and later, 24h on earlier models | models-configuration.md:255 | ai/cache-retention | 165 requests of pi's, `packages/ai/cache_tests.blood` |
| M232 | matched | supportsStrictMode sends strict JSON-schema tools | models-configuration.md:255 | ai/azure-openai-base-url, ai/openai-codex-stream | 1392 requests of pi's, `packages/ai/strict_tests.blood` |
| M233 | matched | supportsOpenAIGrammarTools sends grammar tools as custom Responses tools | models-configuration.md:255 | ai/constrained-sampling | 6700 conversations of pi's, `packages/ai/grammar_tests.blood` |
| M234 | matched | supportsAdditionalTools declares tools in additional_tools input items at their message | models-configuration.md:255 | ai/transcript-tool-changes | 5400 conversations of pi's, `packages/ai/later_changes_tests.blood` |
| M235 | matched | supportsToolSearch adds later tools through client-executed tool search | models-configuration.md:255 | ai/transcript-tool-changes | 5400 conversations of pi's, `packages/ai/later_changes_tests.blood` |
| M236 | matched | supportsExplicitPromptCacheMode sends prompt_cache_options only to models that accept it | models-configuration.md:255 | ai/cache-retention, ai/openai-responses-chatgpt-sign-in | 165 requests of pi's, `packages/ai/cache_tests.blood` |
| M237 | matched | supportsMidConvoEffort sends thinking changes as input items so the prompt cache survives | models-configuration.md:255 | ai/openai-responses-mid-convo-effort, ai/openai-codex-stream | 5400 conversations of pi's, `packages/ai/later_changes_tests.blood` |
| M238 | matched | supportsMaxOutputTokens false leaves out max_output_tokens | models-configuration.md:255 | ai/openai-responses-compat, ai/openai-codex-stream | side by side with pi, 36,000 random cases; a varied 214 in responses_tests.blood |

## Compat anthropic-messages

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M239 | matched | supportsEagerToolInputStreaming false uses the legacy fine-grained tool streaming beta header | models-configuration.md:274 | ai/anthropic-eager-tool-input-compat, ai/anthropic-eager-tool-input-e2e | e2e test is live; side by side with pi, 20,300 random cases; a varied 150 in anthropic_tests.blood |
| M240 | matched | supportsLongCacheRetention false omits the cache TTL | models-configuration.md:274 | ai/cache-retention, ai/anthropic-long-cache-retention-e2e | 165 requests of pi's, `packages/ai/cache_tests.blood` |
| M241 | matched | sendSessionAffinityHeaders sends x-session-affinity when caching is on | models-configuration.md:274 | ai/fireworks-models | side by side with pi, 1,063 requests to 224 models; a varied 137 in hosts_tests.blood |
| M242 | matched | sessionAffinityFormat "openrouter" sends x-session-id instead | models-configuration.md:274 | ai/fireworks-models | side by side with pi, 3,376 requests to 744 models; a varied 52 in routers_tests.blood |
| M243 | matched | supportsCacheControlOnTools false omits cache markers on tools | models-configuration.md:274 | ai/fireworks-models | side by side with pi, 20,300 random cases; a varied 150 in anthropic_tests.blood |
| M244 | matched | supportsTemperature false omits temperature | models-configuration.md:274 | ai/anthropic-temperature-compat | side by side with pi, 20,300 random cases; a varied 150 in anthropic_tests.blood |
| M245 | matched | forceAdaptiveThinking switches a model to or from adaptive thinking | models-configuration.md:274 | ai/anthropic-force-adaptive-thinking | side by side with pi, 20,300 random cases; a varied 150 in anthropic_tests.blood |
| M246 | matched | allowEmptySignature replays unsigned thinking instead of turning it into text | models-configuration.md:274 | ai/anthropic-empty-thinking-signature-compat, ai/xiaomi-token-plan-ams-anthropic-empty-signature-smoke | smoke test is live; side by side with pi, 20,300 random cases; a varied 150 in anthropic_tests.blood |
| M247 | matched | supportsStrictTools sends strict tool schemas | models-configuration.md:274 | ai/anthropic-strict-tool-schema | 1392 requests of pi's, `packages/ai/strict_tests.blood` |
| M248 | matched | supportsMidConvoEffort sends effort changes as system messages with thinking binding | models-configuration.md:274 | ai/anthropic-mid-conversation-effort, ai/anthropic-thinking-binding-e2e | 4500 conversations of pi's, `packages/ai/claude_later_tests.blood`; pi 1.12.0 and serum side by side |
| M249 | matched | supportsMidConvoSystemMessages sends later system messages in place | models-configuration.md:274 | ai/transcript-tool-changes | the same |
| M250 | matched | supportsMidConvoToolChanges sends tool additions and removals as native blocks | models-configuration.md:274 | ai/transcript-tool-changes | the same |
| M251 | matched | supportsMessageThreads continues from the previous reply on the server and sends only new messages (default on api.anthropic.com only) | models-configuration.md:274 | ai/anthropic-message-threads | 48 whole sessions of pi's, with the flag and without, `packages/ai/threads_tests.blood` and `packages/serum/threads_tests.blood` |
| M252 | matched | allowedFallbackModels lets Anthropic answer a refusal with a listed fallback model, priced as that model | models-configuration.md:274 | ai/anthropic-sse-parsing, ai/anthropic-mid-conversation-effort, ca/model-registry | 180 requests and replies of pi's and its own list, `packages/ai/claude_fallback_tests.blood` |

## Compat other apis

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M253 | matched | Bedrock supportsStrictMode enables strict tool schemas | models-configuration.md:293 | ai/bedrock-convert-messages | 1392 requests of pi's, `packages/ai/strict_tests.blood` |
| M254 | matched | Bedrock supportsReasoningReplay false drops earlier reasoning | models-configuration.md:293 | ai/bedrock-convert-messages | - |
| M255 | matched | Mistral supportsMidConvoSystemMessages (default false) sends later system messages in place | models-configuration.md:300 | - | ai/mistral_tests "requests, events and replies" |
| M256 | matched | Mistral supportsStrictMode (default false) enables strict tools | models-configuration.md:300 | ai/mistral-tool-schema | 1392 requests of pi's, `packages/ai/strict_tests.blood` |
| M257 | matched | Google supportsStrictMode enables validated function calling (detected for Gemini 3 and later) | models-configuration.md:307 | ai/google-shared-convert-tools | 1392 requests of pi's, `packages/ai/strict_tests.blood` |
| M258 | matched | Google thinkingConfig sends a thinking level or a token budget | models-configuration.md:307 | ai/google-thinking-level-map | side by side with pi, 10,542 random cases; a varied 174 in google_tests.blood |
| M259 | matched | Google requiresToolCallId sends tool call IDs on calls and responses | models-configuration.md:307 | ai/google-shared-gemini3-unsigned-tool-call | side by side with pi, 10,542 random cases; a varied 174 in google_tests.blood |
| M260 | matched | System One imageInput chooses assets, images or state-image-urls as the image form | models-configuration.md:317, models.md:158 | ai/typesafe-system-one, ai/cloudflare-workers-ai-system-one, ca/model-runtime-classifiers | random requests of pi's, `packages/ai/media_tests.blood`; `serum/media_models_tests.blood` |
| M261 | matched | System One sendImageOptInHeader sends TypeSafe's experimental-image header | models-configuration.md:317 | ai/typesafe-system-one | the same |

## Custom providers

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M262 | matched | An extension registers a provider with pi.registerProvider(), as a complete Provider or as a legacy ProviderConfig | custom-provider.md:19, models.md:264, models.md:5 | ca/agent-session-dynamic-provider, ca/model-runtime-modify-models-compat | `extension_providers_tests.blood` has the form with a name and a config, `whole_providers_tests.blood` complete ones, side by side with pi |
| M263 | matched | Pi waits for asynchronous extension factories, so their providers count for startup model selection and --list-models | custom-provider.md:19 | - | `extension_providers_tests.blood`: it chooses the model at the start and is in `--list-models` |
| M264 | matched | Registering only baseUrl or headers for an existing provider keeps its models and auth | custom-provider.md:32, custom-provider.md:7 | ca/model-registry | `extension_providers_tests.blood`, side by side with pi |
| M265 | matched | Supplying models in the legacy form replaces that provider's chat, image and decision models | custom-provider.md:19 | ca/model-registry, ca/model-runtime-images | `extension_providers_tests.blood`, side by side with pi: all three kinds |
| M266 | matched | An extension can register a compatible endpoint with its own model list | custom-provider.md:51 | ca/model-registry | `extension_providers_tests.blood`, side by side with pi |
| M267 | matched | One provider can register image and classifier models together with their implementations | custom-provider.md:82 | ca/model-runtime-images | `brought_media_tests.blood`, side by side with pi: both kinds, a stop, an error, other code later, saved keys and overrides |
| M268 | matched | A provider registered at command time takes effect at once, without a reload | custom-provider.md:82 | ca/agent-session-dynamic-provider | `extension_providers_tests.blood`: in `ctx.modelRegistry` at once, and the next request goes there, also within a reply |
| M269 | matched | pi.unregisterProvider() removes the provider and restores the built-in behaviour it replaced | custom-provider.md:82 | ca/model-registry | `extension_providers_tests.blood`, side by side with pi |
| M270 | matched | models.json overrides apply on top of an extension's native provider | custom-provider.md:19 | ca/model-runtime-modify-models-compat, ca/model-registry | `whole_providers_tests.blood`, side by side with pi: names, addresses, headers, keys, `compat`, new and changed models |
| M271 | matched | A registration that fails leaves the existing provider unchanged | - | ca/model-registry | `extension_providers_tests.blood`, side by side with pi: eight kinds of failure |
| M272 | matched | A provider can add its own OAuth login, refresh and token resolution, and then appears in /login | custom-provider.md:126, custom-provider.md:7 | ca/model-runtime-auth-options, ca/suite/regressions/5433-extension-oauth-prompt-input | `brought_logins_tests.blood`; `modifyModels` is refused |
| M273 | matched | A provider can discover models at runtime with refreshModels, with cancellation and optional persistence | custom-provider.md:145, custom-provider.md:7 | ai/models-runtime, ca/model-runtime-modify-models-compat | `found_models_tests.blood` |
| M274 | matched | A provider can reuse a built-in streaming API and customise only auth, URLs, headers or filtering | custom-provider.md:168 | ca/provider-composer-routing | `own_streams_tests.blood`: an OpenAI and an Anthropic request with another key, address and headers, side by side with pi |
| M275 | matched | A provider can implement its own wire protocol with streamSimple | custom-provider.md:178, custom-provider.md:7 | ca/model-registry | `own_streams_tests.blood`, side by side with pi |
| M276 | matched | A stream emits one start, balanced text, thinking and tool-call events, then exactly one done or error | custom-provider.md:178 | ai/faux-provider, ai/event-stream | `own_streams_tests.blood`, side by side with pi. A stream that isn't like that ends with an error or loses the odd parts; pi waits for ever or shows a second start |
| M277 | matched | Extensions can inspect or replace the payload, read response headers and observe provider events on every request | custom-provider.md:178 | ai/provider-error-response, ai/bedrock-response-headers, ai/openai-completions-provider-stream-event, ca/sdk-stream-options | `own_streams_tests.blood` for an extension's own streams and for built-in APIs it uses, side by side with pi; `extension_events_tests.blood` for Serum's requests |
| M278 | matched | Error and aborted replies carry an errorMessage, and successful ones carry usage and cost | custom-provider.md:206 | ai/faux-provider, ai/tokens | `own_streams_tests.blood`, side by side with pi |
| M279 | matched | Extensions can replace a finished reply's cost in message_end | - | ca/suite/regressions/3982-message-end-cost-override | `message_end_tests.blood`: pi's 0.123 in the event and the session, with text and with a tool call, recorded from pi 1.12.0 |
| M280 | matched | Extension commands can call models through ctx.modelRegistry | models.md:243 | ca/suite/regressions/8964-extension-provider-streaming | `extension_models_tests.blood`: a command talks with a model |
| M281 | matched | Extensions can import the pi-ai models entry point | - | ca/suite/regressions/11156-pi-ai-models-virtual-module | `own_streams_tests.blood`: the same module under both names, side by side with pi |

## Virtual models

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M282 | matched | An extension registers a virtual model that routes each request to a physical model and thinking level | virtual-models.md:7, virtual-models.md:31 | ca/virtual-models, ca/suite/virtual-models | `virtual_models_tests.blood`, side by side with pi |
| M283 | matched | A virtual model appears in /model, --model, scoped models and settings, under any provider ID | virtual-models.md:31 | ca/virtual-models | `virtual_models_tests.blood`, side by side with pi; settings, `--model`, `--models` and RPC; the chat's `/model` has the same list |
| M284 | matched | A virtual model under a physical provider needs that provider's credentials; under an unused ID it is always available | virtual-models.md:31 | ca/virtual-models | `virtual_models_tests.blood`, side by side with pi |
| M285 | matched | A virtual model hides a physical model that later gets the same ID | virtual-models.md:31 | - | `virtual_models_tests.blood`, side by side with pi |
| M286 | matched | thinkingLevels defaults to off; contextWindow, maxTokens and input describe the model before its first reply | virtual-models.md:31 | - | `virtual_models_tests.blood`, side by side with pi |
| M287 | matched | Registering the same provider and ID replaces the virtual model; pi.unregisterVirtualModel() removes it | virtual-models.md:31 | ca/virtual-models | `virtual_models_tests.blood`, side by side with pi |
| M288 | matched | Replies record the physical model while the session keeps the virtual selection | virtual-models.md:7 | ca/suite/virtual-models, ca/virtual-models | `virtual_models_tests.blood`, side by side with pi |
| M289 | matched | Resuming restores the virtual selection, or the last physical model if the virtual one is gone | virtual-models.md:7 | ca/virtual-models | `virtual_models_tests.blood`, side by side with pi |
| M290 | matched | The footer shows the routed model next to the selection | virtual-models.md:7 | ca/footer-width | serum/footer_tests |
| M291 | matched | /session lists cost per physical model | virtual-models.md:7 | ca/agent-session-stats | serum/footer_tests; 40 sessions as in pi |
| M292 | matched | Context limits come from the physical model that answered last, and Pi compacts before sending to a model with a smaller window | virtual-models.md:7 | ca/suite/virtual-models | `virtual_models_tests.blood`, side by side with pi |
| M293 | matched | route() receives a reason: user, continuation, retry or direct | virtual-models.md:63 | ca/suite/virtual-models | `virtual_models_tests.blood`, side by side with pi |
| M294 | matched | route() receives the previous model and, on retry, the failed request | virtual-models.md:63 | ca/virtual-models | `virtual_models_tests.blood`, side by side with pi |
| M295 | matched | The returned thinking level is clamped to the returned model | virtual-models.md:63 | ca/virtual-models | `virtual_models_tests.blood`, side by side with pi |
| M296 | matched | A route that throws, names a virtual model or a model without credentials ends the request with an error reply | virtual-models.md:63 | ca/suite/virtual-models, ca/virtual-models | `virtual_models_tests.blood`, side by side with pi |
| M297 | matched | route() can return JSON state that is stored on the session branch and passed to later requests | virtual-models.md:88 | ca/suite/virtual-models | `virtual_models_tests.blood`, side by side with pi |
| M298 | matched | Direct requests, such as compaction summaries, have no router state | virtual-models.md:88 | ca/suite/virtual-models | `virtual_models_tests.blood`, side by side with pi |
| M299 | matched | A virtual model never forwards the caller's credentials to another provider | - | ca/virtual-models | `virtual_models_tests.blood`, side by side with pi |
| M300 | matched | The bundled jev-router example plans on a strong model and switches once to a cheaper one after the first edit | virtual-models.md:88 | ca/jev-router-example | pi's own example file ran in both, by hand |

## Decision models

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M301 | matched | Decision models answer choice, bool and score questions about JSON state with probabilities | models.md:158 | ai/typesafe-system-one, ai/classifier-models | `ai/media_tests`: 500 calls as real pi |
| M302 | matched | Built-in decision models come from typesafe, openrouter, cloudflare-workers-ai, vercel-ai-gateway, opencode, opencode-go, openai, baseten and github-copilot | models.md:158 | ai/classifier-models, ai/cloudflare-workers-ai-system-one | ai/media_tests, ai/copilot_tests "its decision models are pi's, and asked under /v1" |
| M303 | matched | Decision and image models never appear in /model and are rejected as chat models | models.md:158, models.md:243 | ai/images-models, ai/classifier-models, ca/model-runtime-images | `media_models_tests` |
| M304 | matched | Codemode scripts list decision models and call models.classify() | models.md:158 | ca/suite/agent-session-codemode | - |
| M305 | matched | Extensions call decision models through ctx.modelRegistry.classify() | models.md:158, virtual-models.md:88 | ca/model-runtime-classifiers | `extension_models_tests.blood` |
| M306 | matched | Decision models with image input judge images; text-only ones return an error | models.md:158 | ai/classifier-models, ai/classifier-images-live | `ai/media_tests`: 500 calls as real pi |
| M307 | matched | Image format and count limits are checked before sending: PNG and JPEG for Jev, up to 32 or 4 images for Clef | models.md:158 | ai/typesafe-system-one, ai/cloudflare-workers-ai-system-one | `ai/media_tests`: 500 calls as real pi |
| M308 | matched | OpenAI's Decisions API takes API keys only, up to 128 images, and explains gateway timeouts instead of retrying | models.md:158 | ai/openai-decisions, ai/classifier-models | `ai/media_tests`: 500 calls as real pi; Serum has no ChatGPT login to refuse |
| M309 | matched | classify() usage and cost are added to the codemode result and count toward the session | models.md:158 | ca/suite/agent-session-codemode, ca/agent-session-stats | - |
| M310 | matched | classify() returns an error result instead of throwing for provider or auth failures | - | ai/typesafe-system-one, ai/openai-decisions | `ai/media_tests`: 500 calls as real pi |
| M311 | matched | A provider can declare a decision model on its own server in models.json, sharing an ID with a chat model | models.md:207 | ca/model-runtime-classifiers | `media_models_tests`: 400 files as real pi |
| M312 | matched | The pi-decision API posts typed questions to a gateway's /decision endpoint | models.md:207 | ai/pi-decision | `ai/media_tests`: 500 calls as real pi |

## Image models

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M313 | todo | Image models from OpenRouter, and Radius when enabled, generate images from text and optional input images | models.md:243 | ai/openrouter-chat-images, ai/openrouter-images, ai/images | live test needs an account |
| M314 | matched | Codemode scripts call models.generateImages() and attach results with image() | models.md:243 | ca/suite/agent-session-codemode | - |
| M315 | matched | aspectRatio and size options are passed to the image service | models.md:243 | ai/openrouter-chat-images, ai/openrouter-images | `ai/media_tests`: 500 calls as real pi |
| M316 | matched | Generated images are not saved to disk | models.md:243 | - | one shown with `image()` is saved to a file, as in pi 1.12.0 |
| M317 | matched | Image failures return stopReason error with a message instead of throwing | models.md:243 | ai/images-models, ai/openrouter-images | `ai/media_tests`: 500 calls as real pi |
| M318 | matched | Extensions generate images through ctx.modelRegistry.generateImages() | models.md:243 | ca/model-runtime-images | `extension_models_tests.blood` |
| M319 | matched | The pi-image API posts image requests to a gateway's /image endpoint | models.md:207 | ai/pi-image | `ai/media_tests`: 500 calls as real pi |

## Llama.cpp

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M320 | matched | /login llama.cpp stores the router URL (default http://127.0.0.1:9931) and an optional API key | llama-cpp.md:63 | ca/llama-extension | `llama_tests "a server is saved with its key once it answers, and goes before the environment"`, `llama_tests "a server that doesn't answer, or refuses the key, isn't saved"` |
| M321 | matched | LLAMA_BASE_URL and LLAMA_API_KEY configure the router without /login | llama-cpp.md:63 | ca/llama-extension | `llama_tests` |
| M322 | matched | The provider stays inactive until it is configured | - | ca/llama-extension | `llama_tests` |
| M323 | matched | /llama loads an unloaded model with progress and unloads a loaded one | llama-cpp.md:85, llama-cpp.md:24, models.md:37 | ca/llama-extension | `llama_command_tests "an unloaded model is loaded with its progress, and a loaded one unloaded once the user says so"` |
| M324 | matched | /llama searches Hugging Face and downloads a chosen repository and quantization with progress | llama-cpp.md:85 | ca/llama-extension, ca/llama-ui | `llama_command_tests "a model is searched, its quantization chosen and the download shown"` |
| M325 | matched | /llama accepts an exact owner/repository[:quant] | llama-cpp.md:85 | ca/llama-ui | `llama_page_tests "a repository typed in full counts until the user browses"`, `llama_command_tests "file names give their quantization, and names of repositories are told from searches"` |
| M326 | matched | Escape during a load or download asks to confirm cancellation | llama-cpp.md:85 | - | `llama_command_tests "Escape asks before it stops a load or a download"` |
| M327 | matched | Hugging Face search uses HF_TOKEN, then the standard token files, or no authentication | llama-cpp.md:85 | ca/llama-extension | `llama_command_tests "the token for Hugging Face is the environment's, or in the first file that has one"` |
| M328 | matched | Pi warns before downloading a gated repository and links to its access page | llama-cpp.md:85 | ca/llama-extension | `llama_command_tests "a gated repository is named with its page before anything is downloaded"` |
| M329 | matched | When other models are loaded Pi asks whether to unload them first; it never deletes model files | llama-cpp.md:85 | - | `llama_command_tests "with other models loaded the user says whether they go first"`, `llama_command_tests "what made room for a model that doesn't load comes back"` |
| M330 | matched | /model lists loaded and sleeping models, and unloaded ones when router autoload is on | llama-cpp.md:85, llama-cpp.md:24, models.md:270 | ca/llama-extension | `llama_tests`; unloaded ones with autoload |
| M331 | matched | Entries are labelled preset, models-dir, hf cache, "same repo as" or "draft for", with loaded models first | llama-cpp.md:85 | ca/llama-model-kind, ca/llama-ui | `llama_page_tests "the list has loaded models first, then by rank and ID, with where each is from"` |
| M332 | matched | If the router disconnects /llama offers Retry and Close, without replaying the operation | llama-cpp.md:85 | - | `llama_command_tests "a router that went away can be asked again, and nothing is done twice"` |
| M333 | matched | /thinking offers the effort levels the chat template reports, or off and medium for older servers and on/off templates | llama-cpp.md:110 | ca/llama-extension | `llama_tests` |
| M334 | matched | An unloaded model keeps the thinking levels found while it last ran | llama-cpp.md:110 | ca/llama-extension | `llama_tests` |
| M335 | matched | Native decision models on llama.cpp 0.6.0 or later appear only as classifiers and use /v1/systemone | llama-cpp.md:119 | ca/llama-extension | `llama_tests`: pi's own entries for a catalog, and a script that asks one |
| M336 | matched | Chat models are also listed as classifiers through llama-cpp-classify | llama-cpp.md:119, models.md:158 | ca/llama-extension | `llama_tests`: as above |
| M337 | matched | Chat-model classification reads next-token label probabilities, up to 62 choice options and 10 score levels | llama-cpp.md:128 | ai/llama-cpp-classify | `ai/llama_decisions_tests`: 170 calls as real pi makes them |
| M338 | matched | A temperature option softens classification probabilities without changing the answer | llama-cpp.md:128 | ai/llama-cpp-classify | side by side with pi; `ai/llama_decisions_tests`; an extension sets it in `extension_models_tests` |
| M339 | matched | All questions of a request share one prompt prefix so the server's cache is reused | llama-cpp.md:128 | ai/llama-cpp-classify | `ai/llama_decisions_tests`: the prompts are pi's |
| M340 | matched | An unreachable router is reported with the server address and the cause | llama-cpp.md:137 | ca/llama-extension | `llama_tests` |
| M341 | matched | The llama.cpp provider and /llama can be disabled in pi config or with "-builtin:llama.cpp" | llama-cpp.md:137 | ca/package-manager, ca/resource-loader | `-builtin:llama.cpp`: `built_ins_tests "a conversation has those that are on, and makes room for an extension's"`; `serum config`: `config_screen_tests "serum config: each file goes on and off in settings as in pi"`; `/llama`: `llama_tests "/llama is for the router's models, unless the part is off or an extension has a command of that name"` |
| M342 | matched | A router preset's section name is the model ID in /model, for example from an NVIDIA RTX recipe | nvidia-rtx-llama-cpp.md:92, nvidia-rtx-llama-cpp.md:14, nvidia-rtx-llama-cpp.md:80 | - | `llama_tests` |

## Mcp config

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M343 | matched | pi mcp add <name> -- <command> adds a stdio server and --url adds an HTTP server, to the user file by default | mcp.md:5, mcp.md:89 | ca/mcp-command | As C174 and C175: `serum/mcp_add_tests.blood` |
| M344 | matched | pi mcp add --local or -l writes the project's .pi/mcp.json | mcp.md:5 | ca/mcp-command | `serum/mcp_add_tests.blood`, "--local means the project's file", and side by side with Pi 1.12.0 |
| M345 | matched | pi mcp add --bearer-token-env-var sends a bearer token from an environment variable | mcp.md:5 | ca/mcp-command | Serum: `serum/mcp_add_tests.blood` |
| M346 | matched | pi mcp add --env sets the server's environment | mcp.md:5 | ca/mcp-command | Serum: `serum/mcp_add_tests.blood` |
| M347 | matched | pi mcp remove deletes a user or project server | mcp.md:89 | ca/mcp-command | `serum/mcp_add_tests.blood`, "--local means the project's file", and side by side with Pi 1.12.0 |
| M348 | matched | pi mcp list connects to every enabled server, prints state, tools and errors, and exits 1 on any problem | mcp.md:5, mcp.md:97, mcp.md:89 | ca/mcp-command | Serum: `serum/mcp_list_tests.blood` |
| M349 | matched | pi mcp list can print JSON | - | ca/mcp-command | Serum: `serum/mcp_list_tests.blood` |
| M350 | matched | Servers are read from ~/.pi/agent/mcp.json, and from .pi/mcp.json only in a trusted project | mcp.md:30 | ca/mcp-extension | `.serum` and `~/.serum/agent`. serum/trust_tests "a project's MCP servers are only there with it" |
| M351 | matched | A project entry replaces the user entry of the same name | mcp.md:30 | ca/mcp-extension | `mcp/config_tests.blood` "a project's entry replaces the one for all projects" |
| M352 | matched | A project entry without command, url or type overrides only enabled, exposure and toolExposure | mcp.md:30 | ca/mcp-extension, mcp/config, ca/config-schemas | `mcp/config_tests.blood`, next to what pi made of 229 pairs of files |
| M353 | matched | A Claude Desktop, Claude Code or Cursor mcpServers entry works unchanged | mcp.md:117, mcp.md:30 | mcp/config | mcp/config_tests "files give the servers, settings and complaints" |
| M354 | matched | mcp.json accepts "$schema"; unknown fields are kept and only the schema flags them | mcp.md:30 | ca/config-schemas, mcp/config-schema, mcp/config | mcp/config_tests "files give the servers, settings and complaints" |
| M355 | matched | Field command names one executable and args its arguments; neither is parsed by a shell | mcp.md:78, mcp.md:30 | mcp/config, mcp/stdio | Serum: `mcp/settings_tests.blood` |
| M356 | matched | Field cwd resolves against the session directory, and a leading ~/ expands in command, args and cwd | mcp.md:30 | ca/mcp-extension | test covers home expansion only; Serum: `mcp/settings_tests.blood` |
| M357 | matched | Field timeout sets the request timeout in seconds (default 60), reset by progress | mcp.md:30 | mcp/client | Serum: `mcp/connection_tests.blood` |
| M358 | matched | Field protocol "2026-07-28" pins the stateless revision; the default is auto | mcp.md:30, mcp.md:107 | mcp/client, ca/mcp-extension | Serum: `mcp/connection_tests.blood` |
| M359 | matched | Field enabled false keeps the entry without connecting | mcp.md:30 | ca/mcp-extension | Serum: `serum/mcp_list_tests.blood` |
| M360 | matched | Field description supplies the server's summary for the prompt, tool search and describeNamespace() | mcp.md:30, mcp.md:218 | ca/suite/agent-session-mcp, mcp/naming | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. The prompt, `tool_search` and `describeNamespace()` |
| M361 | matched | Field type is optional and must be stdio, http or streamable-http; sse is rejected | mcp.md:78 | mcp/config | Serum: `mcp/config_tests.blood` |
| M362 | matched | env and header values take ${NAME} interpolation or a whole-value !command | mcp.md:78 | ca/resolve-config-value | mcp/settings_tests "variables in a setting", "a command as a setting" |
| M363 | matched | Server names allow letters, digits, _ and -, and names differing only in - and _ conflict | mcp.md:78 | ca/mcp-extension, mcp/config | Serum: `mcp/config_tests.blood` |
| M364 | matched | Invalid entries are reported and skipped while other servers connect | mcp.md:78 | ca/mcp-extension | Serum: `serum/mcp_list_tests.blood` |

## Mcp sessions

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M365 | matched | /mcp lists servers with state, tool count, exposure and source, those needing attention first | mcp.md:89, mcp.md:5 | ca/mcp-manager-view | Serum: `serum/mcp_chat_tests.blood`. `serum/mcp_menu_tests.blood` for the menu |
| M366 | matched | /mcp can reconnect, sign in or out, change exposure, and enable or disable a server | mcp.md:89 | - | `serum/mcp_menu_tests.blood`, `serum/mcp_chat_tests.blood`; side by side with Pi 1.12.0 in a terminal: turning off |
| M367 | matched | /mcp saves changes to the defining file without replacing other content | mcp.md:89 | ca/config-schemas | `serum/mcp_menu_tests.blood`, "what /mcp saves is what pi saves, and the rest of the file stays": 188 changes by Pi's own function |
| M368 | matched | /mcp can enable or disable a user server for one trusted project | mcp.md:89 | - | `serum/mcp_menu_tests.blood`, "the menu of /mcp turns a server off for one project, if that's trusted" |
| M369 | different | Outside the TUI /mcp prints status, and /mcp login, logout and reconnect act directly | mcp.md:89 | ca/suite/agent-session-mcp-oauth | `mcp_outside_tests.blood`. Over RPC as in pi 1.12.0. With `-p` Serum prints it, as pi's docs say; pi itself prints nothing |
| M370 | matched | Servers connect in the background at session start; only direct-tool servers hold the first prompt, up to 10 seconds | mcp.md:97 | ca/suite/agent-session-mcp | Serum: `only the first prompt waits for a server`, `a script waits for a server that is still starting` |
| M371 | matched | A script's call to a tool of a connecting server waits for it, and a call to a failed server says why | mcp.md:97 | ca/suite/agent-session-mcp | Serum: `mcp talk: a script waits for a server that is still starting` and `a script hears why a server doesn't come` |
| M372 | matched | Startup reports configuration errors, failed connections and needed sign-ins once | mcp.md:97 | - | Serum: `mcp talk: servers that can't be used aren't started, and the user is told why` |
| M373 | matched | Server log messages are appended to ~/.pi/agent/mcp.log, rotated past 5 MB | mcp.md:97 | ca/mcp-extension | rotation not seen in tests. Serum: `mcp/log_tests.blood`, in `~/.serum/agent/mcp.log` |
| M374 | matched | HTTP connections are retried twice on network errors, 408, 429 and 5xx | mcp.md:97 | ca/mcp-extension | Serum: `mcp/web_tests.blood` |
| M375 | matched | A dropped connection reconnects on the next call, and an expired session is restarted once | mcp.md:97 | ca/mcp-extension, mcp/streamable-http | Serum: `mcp/fleet_tests.blood`, `mcp/web_tests.blood` |
| M376 | matched | When a server changes its tool list, new tools are added and withdrawn ones become unreachable | mcp.md:97 | ca/suite/agent-session-mcp, ca/mcp-extension | Serum: `mcp/follow_tests.blood`, `mcp talk: a tool that comes back is offered again` |
| M377 | matched | Stopping a stdio server closes stdin, then sends SIGTERM, then SIGKILL to its process group | mcp.md:97 | mcp/stdio | process groups are POSIX; Serum: `mcp/program_tests.blood` |
| M378 | matched | --no-mcp disables MCP for one run | mcp.md:218, mcp.md:293 | ca/args | Serum: `serum/mcp_talk_tests.blood` |
| M379 | matched | Extensions add servers for the session with pi.registerMcpServer(); a mcp.json server of the same name wins | mcp.md:287 | ca/suite/agent-session-mcp | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. serum/brought_servers_tests "brought servers: they come and go as extensions say, and one in the user's file stays" |
| M380 | matched | An extension that registers /mcp replaces the built-in MCP support in sessions | mcp.md:293 | ca/resource-loader | `built_ins_tests "a conversation has those that are on, and makes room for an extension's"` |
| M381 | matched | Built-in MCP can be disabled in pi config or with "-builtin:mcp" | mcp.md:293 | ca/resource-loader, ca/package-manager | `-builtin:mcp`: `built_ins_tests "a conversation has those that are on, and makes room for an extension's"`; `serum config`: `config_screen_tests "serum config: each file goes on and off in settings as in pi"` |
| M382 | matched | An extension's own codemode or tool_search replaces the built-in and is used for MCP when it declares reachesTools | mcp.md:293 | ca/suite/agent-session-mcp | one that does not declare it is just a tool, and MCP tools are out of reach then |
| M383 | different | SDK sessions get MCP only when the MCP, codemode and tool-search extensions are added | mcp.md:299 | - | Serum is a program, not a TypeScript library. The program always has MCP, unless it's switched off |

## Mcp protocol

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M384 | matched | Connects to servers over stdio | mcp.md:30 | mcp/stdio, mcp/lines | Serum: `mcp/connection_tests.blood` |
| M385 | matched | Connects to servers over streamable HTTP, answering as JSON or SSE, but not legacy SSE | mcp.md:30 | mcp/streamable-http | Serum: `mcp/web_tests.blood` |
| M386 | matched | Starts with initialize and falls back to server/discover and the stateless 2026-07-28 revision if it is rejected | mcp.md:107 | mcp/client, mcp/streamable-http | Serum: `mcp/connection_tests.blood` |
| M387 | matched | Starts a stdio server once more with 2026-07-28 when it exits after rejecting initialize | mcp.md:107 | ca/mcp-extension | Serum: `mcp/connection_tests.blood` |
| M388 | matched | Accepts servers that negotiate an older protocol version | mcp.md:107 | mcp/client | packages/mcp/README.md, Supported protocol surface; Serum: `mcp/connection_tests.blood` |
| M389 | matched | Answers workspace-roots requests and fails calls that need elicitation or sampling | mcp.md:107 | mcp/client | Serum: `mcp/connection_tests.blood` "a server on the newer protocol is told the folder, and nothing it has to ask the user for", `mcp/fleet_tests.blood`; the same server asked pi 1.12.0 |
| M390 | matched | Follows tool changes of stateless servers on a subscription stream and reopens it when it ends | mcp.md:107 | mcp/client, ca/mcp-extension | Serum: `mcp/follow_tests.blood`, `mcp talk: tools that a server changes meanwhile are in the next request`, `mcp talk: a tool that comes back is offered again, as it is now` |
| M391 | matched | Mirrors tool parameters marked x-mcp-header into HTTP headers on the stateless revision | - | mcp/http-headers, mcp/client | packages/mcp/README.md, Protocol versions. Serum: `mcp/marks_tests.blood` |
| M392 | matched | Resumes a dropped HTTP response stream with Last-Event-ID | - | mcp/streamable-http | packages/mcp/README.md, Supported protocol surface. Serum: `mcp/web_tests.blood` |
| M393 | matched | Cancels aborted and timed-out requests | - | mcp/client | Serum: `mcp/connection_tests.blood` |
| M394 | matched | Limits message size and drops an oversized message while keeping the connection | - | mcp/lines, mcp/pipe, mcp/streamable-http | Serum: `mcp/program_tests.blood` |
| M395 | different | Speaks MCP over a caller-provided pipe to a program started elsewhere | - | mcp/pipe | Serum is a program, not a TypeScript library. The pipe comes from code that calls the library. Serum starts stdio servers itself |
| M396 | different | Client extensions can be declared and their results handled | - | mcp/client | Serum is a program, not a TypeScript library. They are declared by code that calls the library |

## Mcp auth

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M397 | matched | A server that rejects an anonymous connection is shown as needing sign-in, through /mcp or pi mcp login | mcp.md:128 | ca/suite/agent-session-mcp-oauth, mcp/oauth | Serum: `mcp/web_tests.blood`, `serum/mcp_login_tests.blood`, `serum/mcp_chat_tests.blood` |
| M398 | matched | Sign-in uses PKCE with a loopback callback, or a pasted redirect URL | mcp.md:128 | mcp/loopback, mcp/oauth, ca/suite/agent-session-mcp-oauth | Serum: `mcp/sign_in_tests.blood` |
| M399 | matched | Tokens are stored in ~/.pi/agent/mcp-auth.json per server name and URL | mcp.md:128 | ca/mcp-oauth-store | Serum: `mcp/logins_tests.blood`, in `~/.serum/agent/mcp-auth.json` |
| M400 | matched | Access tokens are refreshed when expired or rejected, once across processes | mcp.md:128 | mcp/auth-provider, mcp/oauth, ca/mcp-oauth-refresh | Serum: `mcp/sign_in_service_tests.blood`, `mcp/web_tests.blood` |
| M401 | matched | A request for more scope asks for sign-in again and keeps the scope already granted | mcp.md:128 | mcp/sign-in, mcp/oauth, ca/mcp-oauth-refresh | Serum: `mcp/sign_in_tests.blood` |
| M402 | matched | Signing out deletes the stored credentials | mcp.md:128 | ca/mcp-oauth-store, ca/suite/agent-session-mcp-oauth | Serum: `mcp/sign_in_tests.blood`, `serum/mcp_login_tests.blood` |
| M403 | matched | pi mcp login gives up after --timeout | - | ca/suite/agent-session-mcp-oauth | Serum: `serum/mcp_login_tests.blood` |
| M404 | matched | oauth.clientId and clientSecret use a registered client | mcp.md:128 | ca/mcp-extension | Serum: `mcp/sign_in_tests.blood` |
| M405 | matched | oauth.callbackPort and callbackUrl set a loopback redirect; a missing port is filled in | mcp.md:128 | ca/suite/agent-session-mcp-oauth, ca/mcp-extension | Serum: `mcp/sign_in_tests.blood` |
| M406 | matched | oauth.scope adds scopes to request | mcp.md:128 | ca/suite/agent-session-mcp-oauth | Serum: `mcp/sign_in_tests.blood` |
| M407 | matched | oauth.clientName changes the registered name (default pi) | mcp.md:128 | ca/suite/agent-session-mcp-oauth | Serum: `mcp/sign_in_tests.blood`; the default is `serum` |
| M408 | different | oauth.clientRegistration auto, dcr or cimd chooses dynamic registration or the pi.dev client document | mcp.md:128 | mcp/sign-in, ca/mcp-oauth-refresh | the documents are hosted on pi.dev, so Serum refuses `cimd`. Serum: `mcp/config_tests.blood`, `mcp/sign_in_tests.blood` |
| M409 | matched | oauth.authServerMetadataUrl uses a given metadata document instead of discovery; HTTPS except on loopback | mcp.md:128 | mcp/oauth, ca/mcp-oauth-refresh | Serum: `mcp/config_tests.blood` with the files of pi, `mcp/sign_in_service_tests.blood` |
| M410 | matched | Sign-in rejects a response from another issuer or with another state | mcp.md:128 | mcp/oauth, mcp/sign-in, ca/mcp-oauth-refresh | Serum: `mcp/sign_in_tests.blood` |
| M411 | matched | auth.provider sends a Pi provider's current credential as a bearer token, looked up for each call | mcp.md:204 | ca/mcp-extension, ca/mcp-command | Serum: `mcp provider key: the login of a model provider goes along, as it is at that moment` |
| M412 | matched | auth.provider is accepted only in the user mcp.json and with HTTPS except on loopback | mcp.md:204 | ca/mcp-extension | `mcp/config_tests.blood`, next to what pi made of 229 pairs of files |
| M413 | matched | A 401 with auth.provider reports that /login <provider> is needed | mcp.md:204 | ca/mcp-extension | Serum: `mcp provider key: when it is turned down, the user hears whose login is meant` |

## Mcp tools

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M414 | matched | Tools are named mcp__<server>__<tool>, with unsafe characters replaced and a hash suffix on collision or over 64 characters | mcp.md:78, mcp.md:218 | mcp/naming, ca/mcp-extension | Serum: `mcp/config_tests.blood`, `mcp/fleet_tests.blood` |
| M415 | matched | Exposure codemode (default) makes tools callable only from codemode scripts | mcp.md:218 | ca/suite/agent-session-mcp | Serum: `scripts find and call the tools of a server that the model isn't offered` |
| M416 | matched | Exposure deferred leaves tools undeclared until tool_search loads them | mcp.md:218 | ca/suite/agent-session-mcp | Serum: `tool search: what it finds can be called next, also after leaving, and not where it wasn't found yet` |
| M417 | matched | Exposure direct declares tools to the model like built-ins | mcp.md:218 | ca/suite/agent-session-mcp | Serum: `serum/mcp_talk_tests.blood` |
| M418 | matched | Exposure hidden registers tools but makes them unreachable | mcp.md:218 | ca/mcp-extension | Serum: `serum/mcp_talk_tests.blood` |
| M419 | matched | codemode-deferred is accepted as an alias for codemode | mcp.md:218 | ca/mcp-extension, ca/config-schemas | mcp/config_tests "files give the servers, settings and complaints" |
| M420 | matched | toolExposure overrides exposure per tool by exact name, then by the first matching * pattern | mcp.md:218 | ca/mcp-extension, ca/suite/agent-session-mcp | Serum: `serum/mcp_talk_tests.blood`, `mcp/config_tests.blood` |
| M421 | matched | A direct tool with parameter names providers reject is reached from codemode instead, with a notice | mcp.md:218 | mcp/input-schema, ca/suite/agent-session-mcp | Serum: `a direct tool whose arguments providers refuse is left to scripts, and the user is told` |
| M422 | matched | The system prompt lists servers in an mcp_servers section, appended rather than rewritten when it changes | mcp.md:218 | ca/mcp-extension, ca/suite/agent-session-mcp | Serum: `the prompt names servers whose tools nobody can call now`, and `serum/tool_search_tests.blood` for `deferred` servers |
| M423 | matched | Pi activates codemode or tool_search when a connected server needs it | mcp.md:218 | ca/suite/agent-session-mcp | Serum: `serum/tool_search_tests.blood`, `serum/mcp_talk_tests.blood` |
| M424 | matched | autoEnableCodemode false stops the automatic activation; the project value wins | mcp.md:218 | ca/mcp-extension, ca/suite/agent-session-mcp | `mcp/config_tests.blood`, next to what pi made of 229 pairs of files; `mcp_talk_tests` "codemode stays off when the settings or the chosen tools leave it out, and the user is told" |
| M425 | matched | Pi warns once when non-direct tools cannot be reached | mcp.md:218 | ca/suite/agent-session-mcp | Serum: `codemode stays off when the settings or the chosen tools leave it out, and the user is told` |
| M426 | matched | --tools keeps MCP tools unless it names an mcp__ entry, and --exclude-tools accepts mcp__ patterns | mcp.md:218 | ca/suite/agent-session-mcp | Serum: `--tools without the name of an MCP tool leaves those to scripts`; 5 tool lists side by side with pi 1.12.0 |
| M427 | matched | Tools loaded by tool_search stay declared on that branch after resume | mcp.md:218 | ca/suite/agent-session-mcp | Serum: `tool search: what it finds can be called next, also after leaving, and not where it wasn't found yet`. Serum waits for the server after a resume; pi 1.12.0 with `-c -p` does not, and loses the tool |
| M428 | matched | Text results over 20 KB lose their middle for the model and are saved whole to a temporary file | mcp.md:218 | mcp/output-limit, ca/mcp-extension | Serum: `serum/mcp_talk_tests.blood`, `mcp/content_tests.blood` |
| M429 | matched | Scripts receive the complete CallToolResult, including structuredContent and isError | mcp.md:218 | ca/mcp-extension, mcp/result-schema | Serum: `scripts find and call the tools of a server that the model isn't offered` |
| M430 | matched | Text, images and structured results are converted for the model; other blocks become text | - | mcp/content, mcp/model-content | packages/mcp/README.md, Tools for an LLM. Serum: `mcp/content_tests.blood` |
| M431 | matched | Calls to MCP tools that are no longer registered still render, also in HTML exports | - | ca/suite/regressions/10285-mcp-tool-renderers | serum/mcp_rows_tests "mcp rows: a saved call has its server's name and its arguments, without the server"; serum/export_page_tests for the page; the same session in pi 1.12.0 and Serum in a terminal |
| M432 | matched | list_mcp_resources lists resources, one page for one server or everything for all | mcp.md:265 | ca/suite/agent-session-mcp | Serum: `mcp/resources_tests.blood`, `serum/mcp_resources_tests.blood` |
| M433 | matched | list_mcp_resource_templates lists resource URI templates | mcp.md:265 | ca/suite/agent-session-mcp | Serum: `mcp/resources_tests.blood` |
| M434 | matched | read_mcp_resource returns text and images, and saves other binary resources to a temporary file | mcp.md:265 | ca/suite/agent-session-mcp, mcp/model-content | Serum: `mcp resources: what is read comes as text, pictures and files` |
| M435 | matched | MCP Apps resources (ui://) and resource icons are left out | mcp.md:265 | ca/suite/agent-session-mcp | Serum: `mcp resources: lists and templates of one server and of all` |
| M436 | different | Resource reads are retried once after a transient HTTP error; tool calls are not | mcp.md:265 | ca/mcp-extension | Serum: `mcp resources: a busy server is asked once more, and so is one that forgot the session`. Also after a lost connection |
| M437 | matched | MCP calls pass through extension tool_call and tool_result handlers, so permission gates apply | mcp.md:279 | ca/suite/agent-session-codemode | `serum/mcp_talk_tests` "an extension decides about each call by what the server says of the tool, and sees the answer first", side by side with pi 1.12.0 |
| M438 | matched | pi.getAllTools() reports each server's read-only, destructive, idempotent and open-world hints | mcp.md:279 | ca/suite/agent-session-mcp | the same |

## How pi works

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M439 | matched | A run repeats model request, tool calls and results until no tool result or queued message needs another turn | how-pi-works.md:7 | agent/agent-loop, ca/suite/agent-session-prompt | agent/agent_loop_tests "should handle tool calls and results" and the ones after it |
| M440 | matched | Steering messages enter after the current turn and follow-ups after pending work ends | how-pi-works.md:7 | ca/suite/agent-session-queue, agent/agent | agent/agent_loop_tests "should inject queued messages after all tool calls complete", "lets a natural follow-up request satisfy continuation" |
| M441 | matched | Aborting stops the run and returns queued messages to the editor | how-pi-works.md:7 | - | Pi 1.12.0 and Serum side by side, `parity/reconcile_queue.py`: "stopped with Esc". serum/chat_queue_tests |
| M442 | matched | Requests carry the active branch, the system prompt, tool definitions and skill descriptions | how-pi-works.md:15 | ca/session-manager/build-context, ca/system-prompt | serum/run_session_tests "a run is saved, and --continue", "a run tells the model of the user's skills"; serum/system_prompt_tests |
| M443 | matched | Full skill instructions load only on demand | how-pi-works.md:15 | ca/system-prompt | serum/run_session_tests "a run tells the model of the user's skills"; serum/system_prompt_tests |
| M444 | matched | Prompt templates expand editor input before it becomes a message | how-pi-works.md:15 | ca/suite/agent-session-prompt | serum/run_session_tests "a run tells the model of the user's skills, and a prompt file replaces its name" |
| M445 | matched | Sessions are JSONL files whose entries have IDs and parents, forming a tree | how-pi-works.md:25 | ca/session-manager/tree-traversal, ca/session-manager/file-operations | Pi 1.12.0 and Serum side by side, `parity/reconcile_basics.py`: the same entries with the same parents. sessions/session_tests "each entry follows the one before it", "going back starts a branch" |
| M446 | matched | Continuing from an earlier entry makes a branch in the same file; forking copies history to a new file | how-pi-works.md:25 | ca/session-manager/tree-traversal, ca/agent-session-branching | Pi 1.12.0 and Serum side by side, `parity/reconcile_basics.py`: a branch in the same file, and a fork that leaves the first file alone. sessions/session_tests "going back starts a branch"; sessions/file_tests "a fork copies the whole history into the new folder" |
| M447 | matched | Compaction adds a summary that replaces older messages in requests while the originals stay | how-pi-works.md:25 | ca/session-manager/build-context | Pi 1.12.0 and Serum side by side, `parity/reconcile_basics.py`: the next request starts with the summary, and the file only grew. sessions/context_tests "a summary replaces what came before the entries that were kept" |
| M448 | different | Pi runs in interactive, print, JSON and RPC modes, and in process through the SDK, over the same sessions | how-pi-works.md:33 | ca/print-mode, ca/rpc | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`: one session goes on in print mode, JSON, RPC and the chat. Serum is a program, not a TypeScript library. |
| M449 | matched | Extensions register tools, commands, shortcuts, providers, event handlers, renderers and UI | how-pi-works.md:41 | ca/extensions-discovery | Tools and commands: `extensions/extensions_tests`. Shortcuts: `extensions/shortcuts_tests`. Providers: `serum/extension_providers_tests`. Handlers: `serum/extension_events_tests`. Renderers and UI: `extensions/drawing_tests`. 71 of Pi's own examples run next to Pi (W276) |
| M450 | matched | Skills, prompt templates and themes are loaded as resources and can be shipped in packages through npm or git | how-pi-works.md:41 | ca/resource-loader | Skills and prompt files: `resources_tests "packages bring skills and prompt files after all others, and settings choose among them"`. Themes: `resources/themes_tests` |
| M451 | matched | Project trust is resolved before project settings and resources load | how-pi-works.md:47 | ca/settings-manager | Except `sessionDir`, as in C451. serum/trust_tests "a conversation has the project's files only with it" |
| M452 | matched | Enabled tools run with the operating-system permissions of the Pi process | how-pi-works.md:47 | - | Pi 1.12.0 and Serum side by side, `parity/reconcile_basics.py`: bash has the user's ID and umask, and can't read a file the user can't |

## System prompt

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M453 | matched | The prompt lists active tools with their snippets and guidelines, without duplicates, and leaves hidden tools out | how-pi-works.md:15 | ca/system-prompt, ca/tool-system-prompt-contributions | Pi 1.12.0 and Serum side by side, `parity/reconcile_basics.py`: a guideline given twice is there once, and a tool that is off has no line. serum/system_prompt_tests |
| M454 | matched | The prompt names the current model and is patched, not resent, after a model switch | - | ca/system-prompt, ca/system-prompt-updates | Serum: `the prompt goes out once, and later only what changed`, and 3,000 random changes against pi |
| M455 | matched | Prompt and tools are recorded once per session and reused on resume; changes are appended as patches | - | ca/system-prompt-updates, ai/system-message-replay | Serum: `the prompt goes out once, and later only what changed`, `a conversation that is nearly full is shortened after the reply` |
| M456 | matched | A forced system prompt is sent exactly and never recorded | - | ca/system-prompt, ca/system-prompt-updates | Pi 1.12.0 and Serum side by side, `parity/reconcile_basics.py`: sent to the byte, not in the file, and gone from the next request. serum/extension_events_tests "extensions: what the model is told changes for one run, and the tools stay as they were set" |

## Streaming apis

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M457 | matched | Streams text, thinking and tool calls over anthropic-messages | custom-provider.md:168 | ai/anthropic-sse-parsing, ai/stream, ai/anthropic-opus-4-8-smoke | smoke and stream tests are live; side by side with pi, 20,300 random cases; a varied 150 in anthropic_tests.blood |
| M458 | matched | Streams over openai-completions, tolerating null chunks, missing finish reasons and changing tool-call IDs | custom-provider.md:168 | ai/openai-completions-tool-choice, ai/stream | ai/routers_tests "completions: requests, events and replies"; ai/litellm_tests "a chunk that is null", "a provider that changes a call's id" |
| M459 | matched | Streams over openai-responses and rejects a stream that ends before its terminal event | custom-provider.md:168 | ai/openai-responses-terminal-event, ai/openai-responses-compat | side by side with pi, 36,000 random cases; a varied 214 in responses_tests.blood |
| M460 | todo | Streams over openai-codex-responses by WebSocket or SSE, reusing sockets and falling back to SSE | - | ai/openai-codex-stream | It works like in Pi over both, with both programs on a local server and a made-up token: `ai/codex_tests.blood`, `ai/codex_socket_tests.blood`. Open until someone has tried it with a ChatGPT plan |
| M461 | matched | Streams over azure-openai-responses | custom-provider.md:168 | ai/azure-openai-base-url, ai/azure-openai-responses-reasoning-replay | Serum: `ai/azure_tests.blood` |
| M462 | matched | Streams over google-generative-ai and google-vertex | custom-provider.md:168 | ai/google-raw-stop-reason, ai/google-stream-errors, ai/stream | Serum: `ai/google_tests.blood`, `ai/vertex_tests.blood` |
| M463 | todo | Streams over google-interactions for the AI Ultra plan | - | ai/google-interactions, ai/google-interactions-replay | - |
| M464 | matched | Streams over mistral-conversations | custom-provider.md:168 | ai/mistral-http-transport | Serum: `ai/mistral_tests.blood` |
| M465 | matched | Streams over bedrock-converse-stream | custom-provider.md:168 | ai/bedrock-raw-stop-reason, ai/bedrock-stream-state | Node only, not in browsers |
| M466 | matched | Streams over pi-messages, the protocol of Radius and other Pi gateways | - | ai/pi-messages | serum/own_protocol_tests; 40 cases from pi |
| M467 | matched | Parses SSE correctly for any chunking and line ending | - | ai/sse | ai/wire_tests |
| M468 | matched | Tool-call arguments are shown while still partial and parsed fully at the end; malformed final JSON is rejected | custom-provider.md:178 | ai/streaming-json, ai/streaming-tool-arguments, ai/json-parse, ai/openai-responses-partial-json-cleanup | ai/streaming_json_tests; "a tool call that was never finished" in ai/anthropic_tests and ai/responses_tests |
| M469 | matched | Tool arguments are validated and loosely typed values coerced, with errors listed by path | - | ai/validation, ai/validation-probes | packages/ai/README.md, Validating Tool Arguments; Serum: `agent/validate_args_tests.blood` |
| M470 | different | Provider SDKs load only on the first request to their API | - | ai/lazy-module-load, ai/models-entry | Serum is a program, not a TypeScript library. It is about the size of what gets imported. Serum has no provider SDKs to load |
| M471 | different | A custom fetch can be passed for HTTP requests | - | ai/fetch-option | Serum is a program, not a TypeScript library. No HTTP client can be passed in |
| M472 | different | transformHeaders gets the final say over request headers | - | ai/models-runtime, ai/images-models, ca/model-runtime-auth-options | Serum is a program, not a TypeScript library. Extensions change headers with `before_provider_headers` (W303) |
| M473 | different | Deferred replies can be submitted, polled, fetched and cancelled where a provider supports it | - | ai/providers, ca/model-runtime-modify-models-compat | Serum is a program, not a TypeScript library. In Pi only code that calls the library can ask for one |
| M474 | matched | The pi-ai library keeps its old global API on the compat entry point | - | ai/compat-env, ai/images-models | serum/direct_calls_tests, the same extension in real pi 1.12.0. The lists of models are Serum's own, see CLONE-MAP |
| M475 | different | pi-ai has a small login command that writes auth.json to the current directory | - | - | Serum is a program, not a TypeScript library. `serum auth login` signs in, and saves to the one auth.json |
| M476 | matched | Missing auth on a direct API call throws at once instead of returning a stream | custom-provider.md:178 | ai/pre-generation-error | serum/direct_calls_tests "what an extension imports answers and asks as in pi". In an extension pi never throws here either: the stream ends with the error, and nothing is sent |
| M477 | matched | Token counts can be estimated for text not yet reported by a provider | - | ai/context-estimate | "estimate: the provider's count, then a guess" in `ai/responses_tests.blood`, with the cases of pi's test |

## Thinking

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M478 | matched | Thinking turned off is sent explicitly to models that need it and left out for models that cannot disable it | models.md:114 | ai/anthropic-thinking-disable, ai/google-thinking-disable, ai/mistral-reasoning-mode | "each model is asked as pi asks it, at every level" in ai/hosts_tests, routers_tests and cloudflare_tests; ai/compat_tests "a model that can't stop thinking" |
| M479 | matched | Claude models that need it use adaptive thinking with an effort value, also on Bedrock and Copilot | - | ai/bedrock-thinking-payload, ai/github-copilot-anthropic, ai/anthropic-force-adaptive-thinking | ai/bedrock_tests "every model has pi's prices, limits and levels, and is asked as pi asks it", ai/claude_later_tests, ai/copilot_tests "every model is asked as pi asks it" |
| M480 | matched | xhigh works on supporting models and fails on others when called directly | models.md:114 | ai/xhigh | serum/direct_calls_tests: `stream()` sends `xhigh` and `max` as asked, `streamSimple()` the nearest level the model has |
| M481 | matched | Claude can think between tool calls | - | ai/interleaved-thinking | ai/anthropic_tests "requests, events and replies"; not tried live |
| M482 | matched | Mistral uses prompt_mode or reasoning_effort depending on the model | - | ai/mistral-reasoning-mode | Serum: `ai/mistral_tests.blood` |
| M483 | matched | Thinking and its signature are replayed to the same model across turns | - | ai/openai-completions-reasoning, ai/openai-completions-reasoning-details, ai/openai-completions-reasoning-opaque, ai/bedrock-redacted-reasoning, ai/google-thinking-signature, ai/google-shared-signed-empty-blocks, ai/openai-reasoning-replay-e2e, ai/radius-thinking-replay-e2e | Pi 1.12.0 and Serum side by side, `parity/reconcile_basics.py`: after a tool and in a resumed session. For the other APIs "requests, events and replies are pi's" in ai/anthropic_tests, responses_tests, google_tests and bedrock_tests. two are live |
| M484 | matched | Pi can show when a provider dropped reasoning from the context, with the reason | - | ca/interactive-mode-assistant-diagnostics, ai/openai-responses-input-transformations | serum/notices_tests, ai/responses_tests |

## Conversation replay

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M485 | matched | A session can switch provider and model mid-conversation and keep text, tool calls and results | custom-provider.md:214 | ai/cross-provider-handoff, ai/openai-responses-reasoning-replay-e2e | serum/talk_tests "a conversation goes on at another provider and back"; "requests, events and replies" in ai/routers_tests, anthropic_tests, responses_tests, google_tests, mistral_tests and bedrock_tests |
| M486 | matched | Another model's thinking is dropped rather than sent as text | - | ai/transform-messages-cross-model-thinking | "requests, events and replies" in ai/routers_tests, anthropic_tests, responses_tests, google_tests, mistral_tests and bedrock_tests |
| M487 | matched | Tool-call IDs and signatures are normalized for the target provider | - | ai/tool-call-id-normalization, ai/openai-responses-foreign-toolcall-id, ai/transform-messages-copilot-openai-to-anthropic | "requests, events and replies" in ai/routers_tests, anthropic_tests, responses_tests, google_tests, mistral_tests and bedrock_tests |
| M488 | matched | Tool calls without a result get a synthetic result so the request stays valid | - | ai/tool-call-without-result, ai/transform-messages-copilot-openai-to-anthropic | "requests, events and replies" in ai/routers_tests, anthropic_tests, responses_tests, google_tests, mistral_tests and bedrock_tests |
| M489 | matched | Responses replay gives text blocks unique IDs and keeps tool-call status and namespaces | - | ai/openai-responses-message-id, ai/openai-responses-tool-call-replay, ai/openai-responses-namespace | `packages/ai/responses_tests.blood`: "requests, events and replies are pi's" (ids and status), "a call keeps the namespace it came with"; saved and read again in `packages/serum/jsonl_tests.blood` |
| M490 | matched | Empty or whitespace-only messages are accepted | custom-provider.md:214 | ai/empty | "requests, events and replies" in ai/routers_tests, anthropic_tests, responses_tests, google_tests, mistral_tests and bedrock_tests |
| M491 | matched | Empty tool results are sent as "(no tool output)" | - | ai/openai-responses-empty-tool-result, ai/openai-completions-tool-result-images | side by side with pi, 36,000 random cases; a varied 214 in responses_tests.blood |
| M492 | matched | Missing or null message content is treated as empty | - | ai/lax-message-content, ca/suite/lax-message-content | `lax_content_tests.blood`: twelve broken sessions and twenty-one tool results, recorded from pi 1.12.0. What a `message_end` handler returns: `message_end_tests.blood` |
| M493 | matched | Unknown content blocks are skipped instead of failing the request | - | ai/bedrock-convert-messages | `lax_content_tests.blood`. pi sends an unknown block of a user message as a broken image to chat models; Serum leaves it out for all |
| M494 | different | Emoji and unpaired surrogates do not break requests | custom-provider.md:214 | ai/unicode-surrogate | Half a character becomes U+FFFD, pi takes it out: serum/talk_tests "half a character". Emoji: "requests, events and replies" in ai/routers_tests, anthropic_tests, responses_tests, google_tests, mistral_tests and bedrock_tests |
| M495 | matched | Tool results can carry images on vision models | custom-provider.md:214 | ai/image-tool-result, ai/openai-responses-tool-result-images, ai/google-shared-image-tool-result-routing | "requests, events and replies" in ai/routers_tests, anthropic_tests, responses_tests, google_tests, mistral_tests and bedrock_tests |
| M496 | matched | Images in failed Claude tool results are moved after the results | - | ai/anthropic-error-tool-result-images, ai/bedrock-convert-messages | side by side with pi, 20,300 random cases; a varied 150 in anthropic_tests.blood |
| M497 | matched | Messages must be JSON-serializable, so a conversation can be saved and restored | - | ai/message-types | serum/run_session_tests "messages come back from their saved form as they were" |
| M498 | matched | Text can be read out of string or block content | - | ai/text | "the text of content is its text blocks" in `lax_content_tests.blood` |

## Tool sampling

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M499 | matched | A tool can prefer or require strict schemas; prefer falls back and require fails when unsupported | - | ai/constrained-sampling, ai/anthropic-strict-tool-schema, ca/builtin-tool-strict-mode | packages/ai/README.md, Constrained Sampling for Tools; 1392 requests of pi's, `packages/ai/strict_tests.blood` |
| M500 | matched | When a provider rejects a strict tool, Pi retries once non-strict and remembers it for the session | - | ai/anthropic-strict-tool-fallback, ai/bedrock-strict-tool-fallback, ai/strict-tool-rejections | `packages/ai/strict_tests.blood`, `packages/serum/strict_tools_tests.blood`, and run beside pi 1.12.0 |
| M501 | matched | A caller can force or forbid tool use with a tool choice | - | ai/azure-openai-tool-choice, ai/openai-completions-tool-choice | `packages/ai/tool_choice_tests.blood` "a tool choice goes out as pi's own code sends it"; from an extension in `packages/serum/extension_models_tests.blood` "they talk with a model" |

## Errors and retries

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M502 | matched | Transient provider errors are retried with a capped, growing delay; quota and billing errors are not | custom-provider.md:206 | ai/retry, ca/agent-session-retry, ca/suite/agent-session-retry-events | Serum: `serum/retries_tests.blood`, `ai/retry_tests.blood` |
| M503 | matched | Network drops, DNS failures, WebSocket limits and explicit retry messages count as transient | - | ai/retry, ca/suite/regressions/3317-network-connection-lost-retry, ca/suite/regressions/6904-dns-transport-retry, ca/suite/regressions/12124-websocket-connection-limit-retry, ca/suite/regressions/6019-explicit-provider-retry-message | Serum: `ai/retry_tests.blood` |
| M504 | matched | Request-level retries honour Retry-After and fail at once when the delay exceeds the limit | - | ai/provider-retry, ai/openai-completions-retry, ai/google-shared-retry, ca/suite/regressions/7572-provider-retry-settings-merge | ai/patience_tests; for every provider, where pi leaves Mistral out and Bedrock to the SDK of AWS |
| M505 | matched | A context overflow is recognised across providers and leads to compaction and a retry | custom-provider.md:206 | ai/overflow, ai/context-overflow, ca/suite/regressions/request-size-overflow | ai/overflow_tests; W206 for the compaction and the retry |
| M506 | matched | An oversized request (HTTP 413 or provider codes) counts as context overflow | - | ai/github-copilot-request-size-overflow, ai/overflow | ai/overflow_tests |
| M507 | matched | Provider error bodies are shown, shortened, instead of a bare status | - | ai/error-body, ai/provider-error-body-passthrough, ai/provider-error-body-regression | ai/patience_tests "what a provider says about a refusal is shown, and a long one shortened" |
| M508 | matched | The provider's original stop reason is kept, and refusals and content filters become errors | - | ai/openai-completions-raw-stop-reason, ai/mistral-raw-stop-reason, ai/google-raw-stop-reason, ai/bedrock-raw-stop-reason, ai/google-stop-reason-continuation | "requests, events and replies" in ai/routers_tests, anthropic_tests, responses_tests, google_tests, mistral_tests and bedrock_tests |
| M509 | matched | Aborting ends the reply as aborted, and the conversation can continue | custom-provider.md:178 | ai/abort | `stopped_reply_tests.blood`: 43 stops over RPC in pi 1.12.0 and Serum, with the request after each |
| M510 | matched | A cancelled reply keeps the token counts received so far | - | ai/tokens | `stopped_reply_tests.blood`: tokens and cost of the same 43 stops |
| M511 | matched | Replies record the response ID and the model that actually served them | - | ai/responseid, ai/openai-completions-response-model | Pi 1.12.0 and Serum side by side, `parity/reconcile_models.py`, replies: the response ID from all three APIs; the served model from Chat Completions and Messages, which the script asserts. From Responses neither program records it |
| M512 | matched | Output limits are clamped so input plus output fits the context window | - | ai/clamp-max-tokens | side by side with pi, 1,063 requests to 224 models; a varied 137 in hosts_tests.blood |
| M513 | matched | Branch and compaction summaries use the same auth and base URL as the session | - | ca/suite/regressions/11520-sdk-summary-oauth-auth, ca/suite/regressions/6324-branch-summary-ambient-auth, ca/suite/regressions/6768-copilot-compaction-base-url | `serum/summary_way_tests.blood`; an address from a Copilot login: `serum/copilot_login_tests.blood`, "what is sent to Copilot goes where the login says, and nowhere else" |
| M514 | matched | Catalog and management HTTP requests retry a transient failure once within one timeout budget | - | ca/management-http | ai/fetch_tests "fetch: the attempts share one time budget (pi management-http)"; the version check has one budget of 10 s for the first attempt and two retries; catalogs have 4 s for each attempt and no shared budget, both as in Pi |
| M515 | matched | Compaction uses the settings of the model selected at that moment, including per-model token settings | - | ca/suite/agent-session-compaction-model-overrides | serum/summary_way_tests "a summary goes to the model in use, with its key, address, headers and limit"; `settings_tests` |

## Cache and cost

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M516 | matched | PI_CACHE_RETENTION=long asks for the long cache lifetime; the default is short | - | ai/cache-retention, ai/openai-completions-prompt-cache | `SERUM_CACHE_RETENTION`, "the long cache is asked for" in `packages/serum/auth_login_tests.blood` |
| M517 | matched | Cache retention none turns off cache markers, keys and affinity headers | - | ai/cache-retention, ai/openai-completions-prompt-cache, ai/openai-responses-compat | `stopped_reply_tests.blood`: nineteen kinds of model with each choice, recorded from pi 1.12.0 |
| M518 | matched | The session ID keeps requests on the same cache through cache keys and headers | - | ai/openai-codex-cache-affinity-e2e, ai/openai-responses-cache-affinity-e2e, ai/openai-completions-prompt-cache | Pi 1.12.0 and Serum side by side, `parity/reconcile_models.py`: caching, all three APIs |
| M519 | matched | Idle prompt caches are kept warm when the model has a known lifetime and it pays off | models.md:81, custom-provider.md:145 | ca/cache-warmer, ca/sdk-stream-options | Serum: `cache_warming_tests.blood`. 15 conversations against Pi 1.12.0 and a stand-in server: the same requests at the same moments, the same costs |
| M520 | matched | One-hour cache writes are priced at twice the input rate | - | ai/anthropic-cache-write-1h-cost, ai/bedrock-cache-write-1h-cost | side by side with pi, 20,300 random cases; a varied 150 in anthropic_tests.blood |
| M521 | matched | Total tokens equal the sum of input, output and cache tokens | custom-provider.md:206 | ai/total-tokens | Pi 1.12.0 and Serum side by side, `parity/reconcile_models.py`: replies, all three APIs |
| M522 | matched | OpenRouter's billed cost replaces the catalog price, including BYOK upstream cost | - | ai/openrouter-cost, ai/openai-completions-provider-stream-event, ai/openrouter-cache-write-repro | the repro test is live; side by side with pi, 13,500 random cases; a varied 65 in routers_tests.blood |
| M523 | matched | Session totals include tool, summary, cache-warming and extension usage | models.md:158 | ca/agent-session-stats, ca/usage-totals, ca/suite/agent-session-extension-usage | sessions/totals_tests, serum/usage_tests |
| M524 | matched | The footer shows cost and cache hit rate and marks subscription usage | - | ca/footer-width | serum/footer_tests; 150 cases from pi. Radius billing is M97 |
| M525 | matched | Pi detects prompt-cache misses and reports wasted tokens and cost | - | ca/cache-stats | serum/notices_tests, sessions/totals_tests; 45 sessions with pi's answers |

## Schema library

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M526 | different | Builders produce plain JSON Schema with static types, including recursive schemas, bytes and bigint | - | schema/builders | packages/schema/README.md, Builders; static types are TypeScript-only; Serum schemas are plain JSON; the builders serve TypeScript types |
| M527 | matched | Schemas compile without eval and check drafts 2020-12 and 7 | - | schema/conformance, schema/validator | packages/schema/README.md; passes 2,222 of 2,223 core tests; Serum: `schema/suite_tests.blood`, the same answers as pi on all core cases |
| M528 | matched | Errors are listed as JSON Pointer paths at the missing or unknown field | - | schema/validator | packages/schema/README.md; Serum: `schema/suite_tests.blood` |
| M529 | matched | Formats are checked only when supplied, and unresolved $refs throw or reject by option | - | schema/validator | packages/schema/README.md, Options; Serum: `schema/suite_tests.blood`; three address formats differ on rare host names |
| M530 | matched | Coercion converts loosely typed values in three passes without changing the input | - | schema/coerce, schema/coerce-typebox | packages/schema/README.md, Coercion; Serum: `schema/suite_tests.blood` |
| M531 | different | TypeBox 1.x schemas compile as they are and keep their static types | - | schema/typebox-static, schema/validator | packages/schema/README.md, TypeBox schemas; TypeBox is a TypeScript library; the JSON it produces compiles |
| M532 | matched | equal() compares JSON values structurally | - | schema/equal | packages/schema/README.md, Values; Serum: `serum.schema.equal` |
| M533 | different | Repeated types and patterns share their compiled checks | - | schema/shared | internal memory optimisation; Patterns are shared within one schema, not across schemas |

## Telemetry library

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M534 | matched | A model request records a span with provider, model, stop reason, usage and cost, and never prompts or replies | - | ai/telemetry, ai/telemetry-options | packages/ai/README.md, Telemetry; Serum: `stream_reply_within`; "a model request is a span…" in `ai/telemetry_tests.blood`, the same record as pi for the same stream; polls of deferred replies aren't there, as Serum has none |
| M535 | matched | Request duration, time to first chunk, tokens and cost are recorded as metrics | - | ai/telemetry | packages/ai/README.md, Telemetry; Serum: "a request is measured…" and "durations run from the request…" in `ai/telemetry_tests.blood` |
| M536 | matched | Telemetry goes through an adapter; without one a no-op context is used | - | telemetry/telemetry, telemetry/conformance | no exporter included; packages/telemetry/README.md; Serum: the service `Telemetry` with the layers `Telemetry.None` and `Telemetry.InMemory`; `telemetry/telemetry_tests.blood` |
| M537 | matched | Counters, up-down counters and histograms can be declared with typed schemas | - | telemetry/metrics, telemetry/telemetry | packages/telemetry/README.md, Metrics; Serum: the attributes are a struct, checked as you compile; "instruments carry their kind…" in `telemetry/memory_tests.blood` |
| M538 | matched | Trace context can be carried to another process, and spans can link to each other | - | telemetry/propagation | packages/telemetry/README.md, Propagation and Span Links; Serum: "a trace goes on in another process…" and "links come in order…" in `telemetry/telemetry_tests.blood` |
| M539 | matched | The in-memory adapter stores finished traces and metrics for queries | - | telemetry/store | packages/telemetry/README.md, Stored Telemetry; Serum: `telemetry/memory_tests.blood` |
| M540 | matched | A stored trace can be rendered as a text tree | - | telemetry/render | packages/telemetry/README.md, Stored Telemetry; Serum: "traces are printed as pi prints them" in `telemetry/render_tests.blood`, 60 traces recorded from pi |

## Library helpers

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| M541 | different | uuidv7 IDs are time-ordered | - | ai/uuid | Sorted by the millisecond; two of the same one come in any order. "new session IDs sort by when they were made" in `sessions/session_tests.blood` |
| M542 | different | Provider factories can be imported one by one, or all at once with builtinModels() | - | ai/lazy-module-load, ai/models-entry | Serum is a program, not a TypeScript library. It is about what gets imported. Serum has every provider built in |
