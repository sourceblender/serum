<p align="center">
  <img src="assets/providers.png" alt="Providers: serum doesn't come with a model. Bring a key, or a gateway. Either works." width="100%">
</p>

# Providers

serum is the hands. the brain is somebody else's, and you pick whose.

there are two ways in: a gateway that fronts many models, or a provider's own key. you can have both.

> [!NOTE]
> our recorded runs all went through a gateway. the direct providers (40 to chat with, and TypeSafe) are checked against Pi's own
> code, but nobody has tried them with a real account yet. if you do,
> [tell us how it went](https://github.com/sourceblender/serum/issues).

if you run serum from source, `blood run serum.main --` works wherever it says `serum` here.

## through a gateway

any LiteLLM or OpenAI-compatible gateway will do. Export three names:

```sh
export LITELLM_API_BASE="https://<gateway>"
export LITELLM_API_KEY="sk-..."
export LITELLM_MODEL="<model-id>"
serum -p "prompt"
```

or save the first two once, and leave them out of your environment:

```sh
serum auth login litellm     # asks for the address and the key
```

- `/v1` is added to the address when it's missing. `LITELLM_BASE_URL` also works for the address.
- `--api-base`, `--api-key` and `--model` override them for one run.
- `--api-key` is the gateway's if the model is. with `--model groq/gpt-oss` or `--provider groq` it goes to Groq, and only there.
- `--allow-private` permits a gateway on a private network. `--allow-http` permits a cleartext
  `http://` one. Neither applies to direct providers, and an address in `models.json` needs neither.

## with a provider's own key

save the key once, or set it in your environment, and name a model:

```sh
serum auth login groq        # asks for the key, and doesn't show it
serum -p --model groq/gpt-oss "prompt"

export GROQ_API_KEY="..."    # works too
serum -p --provider groq --model gpt-oss --api-key "..." "prompt"    # only this time, never saved
```

OpenRouter can also make the key for you. sign in with your account in the browser, and serum saves what comes back:

```sh
serum auth login openrouter               # opens the browser
serum auth login openrouter --no-browser  # only shows the page, for a machine without one
serum auth login openrouter --api-key     # asks for a key you already have
```

on another machine, paste the address the browser ends up at, or the code in it. `serum auth logout openrouter`
forgets the key here, and it stays good until you delete it in your settings at OpenRouter, or until the end you gave it there. nobody has signed in with a
real account this way yet: OpenRouter's page and its answer to a wrong code are as far as we got.

serum only lists the OpenRouter models your key may use, with that key's limits and prices. so what you allow or block in
your settings there counts here too. serum looks again every four hours, or right away with `serum update --models`, which
gets every provider's list again. when OpenRouter has no list for the key, you see all models. image and decision models
aren't filtered.

with a ChatGPT plan you can use OpenAI's models without paying for an API key:

```sh
serum auth login openai                # opens the browser
serum auth login openai --api-key      # asks for a key instead
serum auth logout openai               # forgets it. do this first to change accounts
```

- the login lasts an hour. serum gets a new one before it ends, and several running serums take turns at it.
- it only goes to `https://api.openai.com`. if `models.json` sends `openai` somewhere else, use a key.
- while you're signed in, `OPENAI_API_KEY` isn't used, not even when a renewal fails. serum says what's wrong instead.
- models that make decisions need a key.
- OpenAI offers this for programs that run on your own machine. nobody has signed in with a real plan yet: OpenAI takes our sign-in page
  and turns down a made-up login as expected, and that's as far as we got.

a SuperGrok, X Premium, Kimi Code or Meta Muse plan works too. here serum shows a code, and you enter it in a browser on any device:

```sh
serum auth login xai                   # opens the page. add --no-browser to open it yourself
serum auth login kimi-coding
serum auth login meta
serum auth login xai --api-key         # asks for a key instead
```

- serum waits until the code is in, and says so when it ran out or was turned down. Ctrl+C stops it.
- the login is renewed before it ends. it only goes to `https://api.x.ai`, `https://api.kimi.com` or `https://api.meta.ai`. if `models.json` sends the
  provider somewhere else, use a key.
- Meta gives serum a key that lasts a day, and serum asks for the next one by itself. when the sign-in itself is over, serum says so and
  you sign in again.
- while you're signed in, `XAI_API_KEY`, `KIMI_API_KEY` and `META_API_KEY` aren't used.
- serum has no app ID of its own at xAI, Kimi and Meta yet and uses pi's, so their pages may name another program, such as Muse Code at Meta.
- nobody has signed in with a real plan yet. we tried it against pretend services.

your ChatGPT plan also has the models of OpenAI's Codex. that's a provider of its own, `openai-codex`, with a login of its own:

```sh
serum auth login openai-codex               # opens the page
serum auth login openai-codex --no-browser  # shows a code to enter on any device
serum -p --model openai-codex/gpt-6.2-sol "hi"
```

- the browser comes back to port 1455 on this machine. when something else has that port, such as OpenAI's own Codex, or the
  browser is on another machine, paste the address you end up at, or only the code in it.
- there is no API key for it, and the login only goes to `https://chatgpt.com`. it's renewed before it ends.
- serum has no app ID of its own here either and uses pi's, which is the one of OpenAI's Codex. nobody has signed in with a real
  plan yet.

a GitHub Copilot plan works as well:

```sh
serum auth login github-copilot        # enter for github.com, or your company's, such as company.ghe.com
```

- serum shows a code for GitHub's page, like above. the login is renewed before it ends, and the list of models with it.
- `/model` shows the models that your plan has. signing in turns on the ones that you never decided about, as pi does. **that changes
  your account's settings at GitHub.** the ones that you or your company turned off stay off.
- requests go to the address that GitHub gives for your plan, and nowhere else. your company's may be in a private network.
- to GitHub, serum looks like Copilot's extension for VS Code, as pi does. GitHub's page may name that one.
- while you're signed in, `COPILOT_GITHUB_TOKEN` isn't used.
- nobody has signed in with a real plan yet. we compared it with pi's sign-in, against a pretend GitHub.

in the chat, `/login` does the same: alone it asks how and who, and `/login groq` goes straight to the key. `/logout` shows
what is saved and forgets the one you pick. next to each provider it says how it stands: `✓` and where its key comes from,
`• not configured`, or `• stored key did not resolve` when a saved `!command` or `$NAME` gives nothing. enter the same command
again and it's run again.

`serum` also opens with nothing set up. after your first `/login` it picks a model of that provider: the one you saved as
your default, or else the one the provider is known for. `/model` changes it. only LiteLLM needs a restart first.

- a saved key goes before the ones in `models.json` and the environment. `serum auth logout groq` forgets it.
- it's in `~/.serum/agent/auth.json`, as plain text that only you can read. it's the format of Pi's file.
- want it somewhere safer? type `$NAME` for a variable, or `!command` for a password manager, such as
  `!op read op://vault/groq/key`. the command runs once for each conversation you open. if it
  fails, because the password manager is locked for example, it's tried again with your next prompt. it can't be used for
  LiteLLM's key yet.
- a key stays with the address it was saved for. if `models.json` would send it somewhere else later, or back to the
  provider's usual address, serum says so and doesn't use it until you save it again. LiteLLM's and Azure's addresses are saved with their keys.
- saving doesn't try the key out. a llama.cpp server has to answer first, though. Vertex AI can't be saved yet, and only the
  accounts of OpenRouter, OpenAI (ChatGPT and Codex), xAI, Kimi Code and GitHub Copilot can be signed in to.

is a provider ready, and what is its key?

```sh
serum auth check --provider groq              # ready, not_ready or invalid. exits with 0, 1 or 2
serum auth check --model gpt-oss --json       # for the provider a run would use. --json is for programs
serum auth print-api-key --provider groq      # the key alone, for another program
serum auth print-bearer-token --provider openrouter   # the same for a sign-in with an account
```

- nothing is asked of the provider, so a wrong key is `ready` too. the reason for anything else goes to stderr.
- a `!command` is run to see whether it gives a key. `--no-refresh` leaves that out.
- these print secrets: the two `print` commands, and `check` with `--credentials`.

| Provider | Id | Key |
|---|---|---|
| Amazon Bedrock | `amazon-bedrock` | `AWS_BEARER_TOKEN_BEDROCK`, or an AWS sign-in (below) |
| Ant Ling | `ant-ling` | `ANT_LING_API_KEY` |
| Anthropic | `anthropic` | `ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_OAUTH_TOKEN` or `ANTHROPIC_API_KEY`, or an identity (below) |
| Azure | `azure` | `AZURE_OPENAI_API_KEY`, with `AZURE_OPENAI_BASE_URL` or `AZURE_OPENAI_RESOURCE_NAME` |
| Baseten | `baseten` | `BASETEN_API_KEY` |
| Cerebras | `cerebras` | `CEREBRAS_API_KEY` |
| Cloudflare AI Gateway | `cloudflare-ai-gateway` | `CLOUDFLARE_API_KEY`, with `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_GATEWAY_ID` |
| Cloudflare Workers AI | `cloudflare-workers-ai` | `CLOUDFLARE_API_KEY`, with `CLOUDFLARE_ACCOUNT_ID` |
| DeepSeek | `deepseek` | `DEEPSEEK_API_KEY` |
| Fireworks | `fireworks` | `FIREWORKS_API_KEY` |
| GitHub Copilot | `github-copilot` | `COPILOT_GITHUB_TOKEN` |
| Google | `google` | `GEMINI_API_KEY` |
| Google Vertex AI | `google-vertex` | `GOOGLE_CLOUD_API_KEY`, or a Google Cloud login (below) |
| Groq | `groq` | `GROQ_API_KEY` |
| Hugging Face | `huggingface` | `HF_TOKEN` |
| Kimi For Coding | `kimi-coding` | `KIMI_API_KEY` |
| Meta | `meta` | `META_API_KEY` |
| MiniMax | `minimax` | `MINIMAX_API_KEY` |
| MiniMax CN | `minimax-cn` | `MINIMAX_CN_API_KEY` |
| Mistral | `mistral` | `MISTRAL_API_KEY` |
| Moonshot AI | `moonshotai` | `MOONSHOT_API_KEY` |
| Moonshot AI CN | `moonshotai-cn` | `MOONSHOT_API_KEY` |
| NVIDIA | `nvidia` | `NVIDIA_API_KEY` |
| OpenAI | `openai` | `OPENAI_API_KEY` |
| OpenCode Go | `opencode-go` | `OPENCODE_API_KEY` |
| OpenCode Zen | `opencode` | `OPENCODE_API_KEY` |
| OpenRouter | `openrouter` | `OPENROUTER_API_KEY`, or a sign-in (above) |
| Radius | `radius` | `RADIUS_API_KEY` |
| Qwen Token Plan Team | `qwen-token-plan` | `QWEN_TOKEN_PLAN_TEAM_API_KEY` or `QWEN_TOKEN_PLAN_API_KEY` |
| Qwen Token Plan Team CN | `qwen-token-plan-cn` | `QWEN_TOKEN_PLAN_TEAM_CN_API_KEY` or `QWEN_TOKEN_PLAN_CN_API_KEY` |
| Qwen Token Plan Individual | `qwen-token-plan-individual` | `QWEN_TOKEN_PLAN_INDIVIDUAL_API_KEY` or `QWEN_TOKEN_PLAN_API_KEY` |
| Qwen Token Plan Individual CN | `qwen-token-plan-individual-cn` | `QWEN_TOKEN_PLAN_INDIVIDUAL_CN_API_KEY` or `QWEN_TOKEN_PLAN_CN_API_KEY` |
| Together | `together` | `TOGETHER_API_KEY` |
| TypeSafe, only for decisions | `typesafe` | `TYPESAFE_API_KEY` |
| Vercel AI Gateway | `vercel-ai-gateway` | `AI_GATEWAY_API_KEY` |
| xAI | `xai` | `XAI_API_KEY` |
| Xiaomi | `xiaomi` | `XIAOMI_API_KEY` |
| Xiaomi Token Plan AMS | `xiaomi-token-plan-ams` | `XIAOMI_TOKEN_PLAN_AMS_API_KEY` |
| Xiaomi Token Plan CN | `xiaomi-token-plan-cn` | `XIAOMI_TOKEN_PLAN_CN_API_KEY` |
| Xiaomi Token Plan SGP | `xiaomi-token-plan-sgp` | `XIAOMI_TOKEN_PLAN_SGP_API_KEY` |
| Z.AI | `zai` | `ZAI_API_KEY` |
| Z.AI Coding CN | `zai-coding-cn` | `ZAI_CODING_CN_API_KEY` |

MiniMax CN and Moonshot AI CN can't connect yet. On December 31, 2026 their servers only spoke TLS 1.2, and
Blood's TLS only speaks 1.3.

where more than one name is listed, the first one wins. each key only goes to its own provider.

a Claude Pro or Max plan won't work here, only an API key. Pi gets those plans through by dressing up as
Claude Code. we'd rather go as ourselves.

### Amazon Bedrock

`serum auth login amazon-bedrock`, or `/login` in the chat, offers three ways: a Bedrock API key (a bearer token), an AWS
profile, or the AWS login you already have. a profile that you save there goes before any AWS keys or Bedrock API key in the environment.

without that, a Bedrock API key in `AWS_BEARER_TOKEN_BEDROCK` is enough. without one serum signs in the way Amazon's own
tools do, and takes the first of these that's there:

1. `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`, with `AWS_SESSION_TOKEN` if you have one.
2. the profile in `AWS_PROFILE`: keys, `aws sso login`, a role, a web identity or a `credential_process`.
3. `AWS_WEB_IDENTITY_TOKEN_FILE` and `AWS_ROLE_ARN`, as Kubernetes and CI set them.
4. what Amazon gives a container.

```sh
aws sso login --profile work
export AWS_PROFILE=work
export AWS_REGION=us-west-2
serum -p --provider amazon-bedrock --model claude-sonnet-5-5 "hi"
```

the region is the one in the model's ARN, then `AWS_REGION`, `AWS_DEFAULT_REGION` and the profile's. keys that
run out are replaced in time and never written down. when Amazon refuses a sign-in serum stops there, and
doesn't try the next one: that could be another account's bill.

not yet: `aws login`, codes from an MFA device, and the keys of an EC2 machine.

### Claude without a key

a program on a server can show Anthropic who it is instead of holding a key. the platform (Kubernetes, for one)
writes a token into a file, and a federation rule in the Claude Console says which of those tokens count:

```sh
export ANTHROPIC_FEDERATION_RULE_ID=fdrl_...
export ANTHROPIC_ORGANIZATION_ID=...
export ANTHROPIC_IDENTITY_TOKEN_FILE=/var/run/secrets/anthropic/token
serum -p --provider anthropic --model claude-opus-4-5 "hi"
```

`ANTHROPIC_SERVICE_ACCOUNT_ID` and `ANTHROPIC_WORKSPACE_ID` go along when they're set. serum trades the file's token
for a short one, gets another before that runs out, and never writes one down. any key wins over this.

this is newer than 0.2.0. until the next release it needs serum [from source](../README.md#from-source).

### Google Vertex AI

an API key is enough. without one serum uses the Google login on this machine:

```sh
gcloud auth application-default login
export GOOGLE_CLOUD_PROJECT=your-project     # or GCLOUD_PROJECT
export GOOGLE_CLOUD_LOCATION=us-central1     # or global, us, eu
serum -p --provider google-vertex --model gemini-4-argon "hi"
```

for a service account, put the path of its key file in `GOOGLE_APPLICATION_CREDENTIALS`. serum gets a
token from Google that lasts an hour, gets another when it's about to run out, and never writes one down.

## your own server, or your own numbers

vLLM, Ollama, LM Studio, SGLang, a proxy: if it speaks a protocol serum speaks, write it into
`~/.serum/agent/models.json`.

```json
{
  "$schema": "https://raw.githubusercontent.com/sourceblender/serum/main/docs/models.schema.json",
  "providers": {
    "house": {
      "baseUrl": "http://localhost:8000/v1",
      "api": "openai-completions",
      "apiKey": "none",
      "models": [{ "id": "Qwen/Qwen3.6-35B", "reasoning": true, "contextWindow": 131072 }]
    }
  }
}
```

then `serum -p --model house/Qwen/Qwen3.6-35B "hi"`.

- it's the format of Pi's `models.json`, so yours works here. `//` comments and a comma too many are fine.
- a server that wants no key still gets an `apiKey`. any word will do.
- every request says that it comes from Serum: a user agent with the version, and a few more headers for OpenRouter, NVIDIA and
  OpenCode. yours go first, so `"User-Agent": ""` says nothing about Serum.
- `apiKey` and the values of `headers` may be a plain value, `$NAME` or `${NAME}` from the environment, or
  `!command`, which runs for every request: `"!op read op://vault/house/key"`. `$$` is a dollar and `$!` is a `!`.
- `authHeader: true` sends the key as `Authorization: Bearer` too, for protocols that have another place for it.
- an address you write here may be private and may be plain `http://`. you wrote it, so you meant it.
- a model that says nothing gets text only, no thinking, 128,000 tokens of context and 16,384 of answer.
- `compat` is for a server with habits. on a provider it goes for all its models, on a model it wins.
- the key here goes before the provider's own variable.

the name of a provider from the table above changes that provider. only a `baseUrl` sends it through a proxy,
`models` adds to its list or replaces a model of the same id, and `modelOverrides` changes single facts:

```json
{ "providers": { "groq": { "modelOverrides": { "openai/gpt-oss-120b": { "contextWindow": 64000 } } } } }
```

your gateway's models aren't set up here. that's LiteLLM's job, and serum believes what it says.

a model that runs best with certain settings can have them always. `samplingParams` go into the request as they are, and
`samplingParamsByThinkingLevel` go over them at one level (`off`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max`):

```json
{ "id": "qwen3.6", "samplingParams": { "top_p": 0.95, "top_k": 20 },
  "samplingParamsByThinkingLevel": { "off": { "temperature": 0.7 }, "high": { "temperature": 1 } } }
```

that works with `openai-completions`, `openai-responses` and `azure-openai-responses`. the other APIs ignore them. a field
serum sends itself is replaced by yours, `model` too, so name only what you mean. only `stream` has to stay on, as serum
can't read an answer that comes in one piece.

pictures are made smaller before the model gets them: 2000 by 2000 pixels and 4.5 MB at most, whether they come from `read`,
an MCP server or an extension. a model that takes more, or less, can say so. what you leave out stays as usual:

```json
{ "id": "llava", "input": ["text", "image"],
  "inputLimits": { "images": { "resize": { "maxWidth": 1024, "maxHeight": 1024, "maxBytes": 1000000, "jpegQuality": 80 } } } }
```

that happens once. after switching models, pictures already in the chat stay as they are.

### caches, routers and queues

a provider keeps the start of a conversation for a few minutes, and reads it again for much less. go for lunch and
it's gone. `SERUM_CACHE_RETENTION=long` asks for the longest it offers: an hour from Claude, 30 minutes or a day from
OpenAI. the longer one costs more to write with Claude, so it's off unless you ask.

these switches of `compat` have to do with it:

- `supportsLongCacheRetention: false` is for a server that won't have it. serum knows which of its own providers won't.
- a cache only helps if the start of a request stays as it was. so OpenAI's newer models are told of a changed prompt, tool list
  or thinking level at the point where it changed, not at the top. a server of yours that understands this gets it with
  `"supportsMidConvoSystemMessages": true`, and for tools and thinking `"supportsAdditionalTools"`, `"supportsToolSearch"` and
  `"supportsMidConvoEffort"`, with `"api": "openai-responses"`.
  the newer Claude models are told the same way. for a server with `"api": "anthropic-messages"` the switches are
  `"supportsMidConvoSystemMessages"`, `"supportsMidConvoToolChanges"` (it needs the first one too) and `"supportsMidConvoEffort"`.
- `promptCacheKeyMode` is for servers that find the cache by the session's name. `enabled` always sends the name,
  `disabled` never, and `auto` sends it to OpenAI, and to others with the long cache.

two gateways choose who answers. tell them whom you want, in their own words, under `compat`:

```json
{ "providers": { "openrouter": { "compat": { "openRouterRouting": { "only": ["anthropic"], "allow_fallbacks": false } } } } }
```

for a model on Vercel's gateway it's `"vercelGatewayRouting": { "only": ["bedrock"] }`, and it takes `only` and `order`.

your own vLLM can let some requests go first: `"vllmPriority": -1` goes before the usual `0`. start it with
`--scheduling-policy priority`.

when Claude Fable 5 or 5.2 refuses, Anthropic may let Opus answer instead, and you pay Opus's price. don't want that? set
`"allowedFallbackModels": []` under `compat`. for a Claude model of your own, list who may answer, each with `provider`,
`model` and `cost`.

on Anthropic's own API, serum sends only what's new since Claude's last reply. Anthropic keeps the conversation in memory for
that, for an hour at most, and not for organisations with zero data retention. if a thread is gone or refused, serum sends
everything again by itself. to always send everything, set `"supportsMessageThreads": false` under `compat`. a gateway that passes
`thread` on can have it too, with `true`.

`promptCache` says for how many seconds the provider remembers a prompt, as in `{ "short": 300, "long": 3600 }`. without it serum
doesn't [keep the cache warm](USING.md) for that model. Anthropic's own models have it already.

serum reads `compat.supportsReasoningReplay` and does nothing with it yet. it tells you so when it starts.

### tools that keep to their schema

some providers can promise that a model fills in a tool's arguments the way the tool wants them. `bash`, `read`, `edit`
and `write` ask for it wherever it's to be had. serum knows that for its own providers. for a server of yours, say so under
`compat`: `"supportsStrictTools": true` if it speaks Anthropic's API, `"supportsStrictMode": true` for all others.

Claude takes no more than about 20 such tools at once. if it refuses, serum asks again without, and leaves it at that for
the rest of the conversation.

a tool of your own [extension](USING.md#give-it-a-tool-of-your-own) asks with `constrainedSampling: { type: "json_schema", strict: "prefer" }`. with
`"require"` it's never sent without, and the request fails where that can't be done.

GPT-5 and later can go further and follow a grammar. that's how they write their `codemode` scripts: as plain JavaScript, not
packed into JSON. your own tool gets the same if it has a single text argument:
`constrainedSampling: { type: "grammar", variants: { openai_lark: "start: /[a-z]+/" } }`, or `openai_regex`. all other models see
an ordinary tool. for a server of yours that takes OpenAI's custom tools, set `"supportsOpenAIGrammarTools": true` under `compat`.

### models that judge, models that draw

some models don't chat. a **decision model** (`"type": "classifier"`) answers typed questions: which of these, how much, yes or
no, each with how sure it is. an **image model** (`"type": "image"`) makes pictures. serum knows Pi's built-in ones, from
TypeSafe, OpenRouter, Cloudflare Workers AI, Vercel, OpenCode, OpenAI, Baseten and GitHub Copilot. they're never in `/model`, as you can't talk
with them.

your own go in `models.json` too, next to the others:

```json
"models": [
  { "id": "judge", "type": "classifier", "api": "typesafe-system-one", "contextWindow": 32000, "input": ["text", "image"] },
  { "id": "brush", "type": "image", "api": "pi-image", "output": ["image"] }
]
```

- each needs its own `api`. the provider's is for chat models. a `classifier` speaks `typesafe-system-one`,
  `llama-cpp-classify`, `cloudflare-workers-ai-system-one`, `openai-decisions` or `pi-decision`, an `image` model `openrouter-images`,
  `openrouter-chat-images` or `pi-image`.
- an entry with the type and id of a built-in model takes its place, and may leave `api` and `baseUrl` out.
- `classifierModelOverrides` and `imageModelOverrides` change single facts, like `modelOverrides` does for chat models.
- `compat` of a decision model says how it takes pictures: `imageInput` is `assets`, `images` or `state-image-urls`, and
  `sendImageOptInHeader` is for TypeSafe's own header.

scripts can [ask them](USING.md#ask-other-models-from-a-script), and extensions with `ctx.modelRegistry`.

### providers from an extension

an extension can bring a provider, or change one:

```ts
export default function (pi) {
  pi.registerProvider("house", {
    baseUrl: "https://models.example.com/v1", api: "openai-completions", apiKey: "$HOUSE_KEY",
    models: [{ id: "big", name: "Big", reasoning: false, input: ["text"], contextWindow: 128000, maxTokens: 8192,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } }],
  });
  pi.registerProvider("groq", { baseUrl: "https://proxy.example.com/groq" });  // same models, other address
}
```

- `apiKey` and `headers` take `$NAME` and `!command`, like in `models.json`. `modelOverrides` there still has the last word.
- `models` takes the place of all models that provider had. without it they stay.
- it can wait for something first: `export default async function`. serum starts when it's done.
- a command may do it too, and the next prompt goes there. `pi.unregisterProvider("groq")` puts back what was there.
- a provider can bring its own sign-in, `oauth` with `name`, `login`, `refreshToken` and `getApiKey`. it's in `/login`, and serum
  renews and saves it. `modifyModels` doesn't work yet.
- with `onDeviceCode({ userCode, verificationUri })` that sign-in shows a code to enter on another device. Enter opens the page and
  copies the code, once. `openBrowserOnConfirm: false` or `copyCodeOnConfirm: false` leaves one of them out.
- `refreshModels` looks up the models while serum runs. it gets `allowNetwork`, the key or login as `credential`, a `signal`, and
  what you kept the last time as `stored`, and gives back the whole list. `publish({ persist })` keeps one for the next start.
  serum asks without the network when it starts, and with it once a chat or `serum --mode rpc` is open. `SERUM_OFFLINE=1` stops that.
  `ctx.modelRegistry.refresh()` asks again.
- `serum --list-models -e house.ts` lists them.

a server that speaks its own language needs `streamSimple`: your code asks it, and tells serum what comes back.

```ts
import { calculateCost, createAssistantMessageEventStream } from "@earendil-works/pi-ai";

pi.registerProvider("house", {
  baseUrl: "https://models.example.com", api: "house-api", apiKey: "$HOUSE_KEY", models: [/* as above */],
  streamSimple(model, context, options) {
    const stream = createAssistantMessageEventStream();
    // push "start", then text, thinking and tool calls, then one "done" or "error"
    return stream;
  },
});
```

when only the address or the key is special, hand over to one of serum's own:
`openAICompletionsApi().streamSimple({ ...model, baseUrl }, context, { ...options, apiKey })`, or `anthropicMessagesApi()`,
`openAIResponsesApi()` and the rest, from `@earendil-works/pi-ai/compat`.

to just ask a model, import `streamSimple()` or `completeSimple()` from there. give it `getModel("groq", "…")` from a command or an
event, once all extensions are loaded. without an `apiKey` it uses the provider's variable, such as `GROQ_API_KEY`, and not a key
you saved in serum. for that, ask `ctx.modelRegistry`. `getModel()` and the key from the environment are newer than 0.2.0.

pi's built-in providers are in `@earendil-works/pi-ai/providers/all`, for the same moment: `builtinModels()` has all of them in one
place, and `getBuiltinModel("groq", "…")` is one model. they have the models serum knows, which takes a key for the provider. newer
than 0.2.0 as well.

models that make images or decide work the same way. name the API in the model, and bring the code that asks it:

```ts
pi.registerProvider("studio", {
  baseUrl: "https://studio.example.com", apiKey: "$STUDIO_KEY",
  models: [{ type: "image", id: "painter", name: "Painter", api: "studio-images", input: ["text"], output: ["image"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } }],
  images: { "studio-images": { async generateImages(model, context, options) { /* gives back the result */ } } },
  // classifiers: { "studio-judge": { async classify(model, context, options) {} } },
});
```

`options` has the key, the headers and a `signal`. scripts and `ctx.modelRegistry` use these models like any other.

when finding the key takes code of its own, hand over a complete provider. `createProvider` makes one:

```ts
import { createProvider } from "@earendil-works/pi-ai";

pi.registerProvider(createProvider({
  id: "house", name: "House", baseUrl: "https://models.example.com", models: [/* as above, each with its `provider` */],
  auth: { apiKey: { name: "House", async resolve({ ctx, credential }) {
    const key = credential?.key ?? (await ctx.env("HOUSE_KEY"));
    return key ? { auth: { apiKey: key, headers: { "X-Team": "blue" } } } : undefined;  // undefined: no key, not available
  } } },
  api: { "house-api": { stream, streamSimple } },
}));
```

- `credential` is what you saved for it, or its `apiKey` in `models.json`. `envApiKeyAuth("House", ["HOUSE_KEY"])` does the usual.
- `resolve` may also give a `baseUrl`, and an `env` for your code. `auth.oauth` is its own sign-in.
- names, addresses, headers and models in `models.json` still go over it.

### llama.cpp

a [llama.cpp](https://github.com/ggml-org/llama.cpp) server in router mode knows its own models, so there's nothing
to write down. say where it is with `/login llama.cpp` or `serum auth login llama.cpp`: it asks for the address (just
press Enter for `http://127.0.0.1:9931`) and for a key, if yours wants one. or use the environment:

```sh
export LLAMA_BASE_URL=http://127.0.0.1:9931
export LLAMA_API_KEY=...        # only if yours wants one
serum --list-models llama.cpp
```

serum asks it each time, since what runs there changes all day. models that are loaded or asleep are listed,
and unloaded ones too when the router loads them by itself. the context, the thinking levels and whether it
takes images come from the server. when it's off you get the last list and the reason.

its models can also judge, for [scripts that ask them](USING.md#classify):

- a model made for it (llama.cpp 0.6.0 or later) is asked through the server's own `/v1/systemone`. it's not in `/model`,
  unless it can talk as well.
- any chat model can do it too. serum has it answer with one letter or digit, and reads how likely each one was. that
  takes up to 62 options for a `choice` and 10 levels for a `score`, and text only.

`/llama` in the chat shows what the router has, loaded models first:

- Enter on a model loads it, and you can watch it come. if others are loaded, you're asked whether they go first.
  Enter on a loaded one unloads it, once you've said yes.
- "Download model…" searches Hugging Face. a name like `owner/repository:Q4_K_M` works as well. pick a size, and the
  router fetches it. some models want you to accept their terms first, and then you get the address of that page.
- Esc asks before it stops a load or a download. the router works for others too, so only what you choose is unloaded, and
  no file is ever deleted.
- the search uses your Hugging Face token if there is one: `HF_TOKEN`, `HF_TOKEN_PATH`, or the file that `hf auth login`
  writes. for a download it's the router that needs a token.

don't want it? `-builtin:llama.cpp` turns the provider and `/llama` off, see [USING.md](USING.md).

to change a fact of one of its models, use `llama.cpp` as the provider in `models.json`. a `baseUrl` there goes
before a saved server, and that before `LLAMA_BASE_URL`. `LLAMA_API_KEY` is never sent to it unless it's the same server.

## naming a model

you don't have to type the whole thing. nobody remembers the whole thing.

| You type | You get |
|---|---|
| `--model groq/gpt-oss` | the Groq model that matches `gpt-oss` |
| `--model gpt-oss` | the match among everything you have a key for |
| `--provider groq --model gpt-oss` | the same as the first one, spelled out |
| `--model gpt-oss:high` | the same model, thinking harder |

- the thinking levels are `off`, `minimal`, `low`, `medium`, `high`, `xhigh` and `max`. `--thinking high`
  does the same job as `:high`. say nothing and a model known to think gets `medium`.
- when a name fits several providers and serum can't tell which you meant, it stops and says so.
- if your gateway's list can't be fetched, a bare name may go to a direct provider you have a key for.
  serum warns you when it does. write `litellm/<name>` to stay on the gateway.
- with no `--model`, `LITELLM_MODEL` is used. without that either, serum takes a usual model
  from a provider you have a key for. it never picks one of your gateway's models for you.

## seeing what you've got

```sh
serum --list-models          # what's listed for every key you've set
serum --list-models qwen     # only what matches
```

a `-` in the table means nobody told us. we don't fill in a number that sounds right.

the gateway's list comes from the gateway. a direct provider's list comes from
[models.dev](https://models.dev), or from OpenRouter and Vercel themselves. none of them sees your key for it. lists are kept in `~/.serum/agent`
(`SERUM_CODING_AGENT_DIR` moves it) and checked again after four hours. if the host is down, the old list still works. the chat doesn't wait for that: it opens with what it has and
looks for newer lists while you type.

## radius, and gateways like it

[Radius](https://radius.earendil.com) is the gateway of the people who make Pi. it says itself which models your key may use, and which one it
recommends. with no model chosen and none saved, serum asks for that one at the start, for at most five seconds. the recommendation
isn't saved as your choice, so it can change.

a gateway of your own that speaks the same protocol goes into `models.json`:

```json
{ "providers": { "work": { "oauth": "radius", "baseUrl": "https://gate.example.com", "apiKey": "$WORK_KEY" } } }
```

- it has its own list and its own key. `RADIUS_API_KEY` is for the provider `radius` and never goes there.
- with a `baseUrl` of its own, `radius` itself goes to that address, and so does `RADIUS_API_KEY`. that's how it is for every provider
  here. a key you saved with `/login` doesn't: save it again for the new address.
- serum doesn't run a `!command` for the key to get the list. use a variable, or `serum auth login work`.
- when your membership's credits run out and the model goes on with pay-as-you-go credits, serum says so once. the footer shows
  `(sub)` or `(payg)`.
- signing in with a browser isn't here yet.
- `serum auth login radius` also adds Radius's own MCP server to the `mcp.json` for all your projects, and that server then uses
  the same login. if the file has that server already, it only gets the login, in place of a sign-in of its own. another server of
  yours that is called `radius` stays as it is. `/login radius` in the chat asks you first.

## what it can't talk to yet

Anthropic and MiniMax speak `anthropic-messages`, OpenAI, xAI and Meta speak `openai-responses`, Google
speaks `google-generative-ai` (`google-vertex` in its cloud), Mistral speaks `mistral-conversations`, Amazon speaks `bedrock-converse-stream`, and most of the others speak `openai-completions`. Vercel
speaks the first for every model. Fireworks and OpenRouter speak two of these, Cloudflare's gateway and GitHub Copilot three, and
OpenCode all four, depending on the model. Pi speaks more, and has a few
providers we haven't wired up. for now these need a gateway in front of them:

| Provider in Pi | Protocol |
|---|---|
| `google-ai-ultra` | `google-interactions` |

the [models checklist](parity/models.md) has every
row.

## for whoever ports the next one

Pi separates two layers. An **API** (`packages/ai/src/api/`) is a wire protocol and exports `stream` and
`streamSimple`. A **provider** (`packages/ai/src/providers/`) is a named endpoint: a base URL, the names
of its keys, a model list, and one or more APIs. Read from Pi's source on 2026-12-31.

| Pi API | Implementation | In Serum |
|---|---|---|
| `openai-completions` | `api/openai-completions.ts` | Yes, for the gateway and most providers above. |
| `openai-responses` | `api/openai-responses.ts` | Yes, for OpenAI, xAI, Meta, OpenCode, Cloudflare and Copilot. |
| `azure-openai-responses` | `api/azure-openai-responses.ts` | Yes, for Azure. |
| `openai-codex-responses` | `api/openai-codex-responses.ts` | Yes, for OpenAI Codex, over a WebSocket or over HTTP with server-sent events. |
| `anthropic-messages` | `api/anthropic-messages.ts` | Yes, for Anthropic, MiniMax, Fireworks, OpenCode, OpenRouter, Vercel, Cloudflare and Copilot. |
| `google-generative-ai` | `api/google-generative-ai.ts` | Yes, for Google and OpenCode. |
| `google-vertex` | `api/google-vertex.ts` | Yes, for Google Vertex AI. |
| `google-interactions` | `api/google-interactions.ts` | Not yet. Google AI Ultra. |
| `mistral-conversations` | `api/mistral-conversations.ts` | Yes, for Mistral. |
| `bedrock-converse-stream` | `api/bedrock-converse-stream.ts` | Yes, for Amazon Bedrock. |
| `pi-messages` | `api/pi-messages.ts` | Yes, for Radius and providers in `models.json`. |

- The providers are one list in [`packages/ai/providers.blood`](../packages/ai/providers.blood). Another
  one that speaks a protocol serum knows starts there.
- Don't copy Pi's generated catalog. Serum reads models.dev and corrects it as Pi does.
- Pi's `faux` provider is a test double, and `typesafe` only has a decision model. Neither is a chat provider
  to port.
- Pi's tests to mirror, by API: `anthropic-*`, `openai-responses-*`, `google-*` and `bedrock-*`, all
  `.test.ts` in `packages/ai/test`.
- Log what differs from Pi in the [clone map](CLONE-MAP.md).
