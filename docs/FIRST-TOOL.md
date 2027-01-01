<p align="center">
  <img src="assets/first-tool.png" alt="Your first tool: give the model a new hand. About forty lines, no permit needed. A test tube in a hard hat and red boots holds up a wrench." width="100%">
</p>

# Build your first tool

a model can't do anything. it can only ask. a **tool** is something it's allowed to ask for.

serum comes with seven. you're going to build the eighth: `spin`, a centrifuge for source files. put a
file in, and it settles into layers:

```text
packages/serum/tools/ls.blood, spun down:
serum (comments): 10
blood (code): 117
air (blank): 9
```

is this useful? a bit. is it small enough to see every part of a real tool? yes, and that's why we're here.

you don't need to know Blood. you need to have [installed it](../README.md#try-it) and cloned this repository.

> [!NOTE]
> **you'll be editing serum itself.** there's a shorter way: serum can load a tool from a TypeScript file,
> [as Pi does](USING.md#give-it-a-tool-of-your-own). here you build one in, so you see how serum works inside. that takes a file in your clone plus two small edits that plug it in.

## how a tool works

1. serum sends the model a list of tools: a name, a description, and the arguments each one takes.
2. the model answers with something like "run `spin` on `ls.blood`".
3. serum checks the arguments, runs your function, and hands the text back.
4. the model reads it and carries on as if it had known all along.

so a tool is two things: a **declaration**, which the model reads, and a **function**, which it never sees.

## 1. write the tool

make `packages/serum/tools/spin.blood`:

```rust
/// serum.tools — `spin`: a centrifuge for source files.
namespace serum.tools

pub fn spin_tool() -> serum.agent.AgentTool {
    serum.agent.AgentTool {
        name: "spin",
        label: "spin",
        description: "Count the code, comment and blank lines in one text file. Only whole-line comments starting with // or # are counted as comments.",
        parameters: schema(r#"{"type":"object","required":["path"],"properties":{"path":{"type":"string","description":"Path to the file to spin (relative or absolute)"}}}"#),
        snippet: .Some("Count a file's code, comment and blank lines"),
    }
}

pub fn spin_file(args: std.json.Value, place: Place) -> serum.agent.AgentToolResult needs { std.sys.Fs } fails { serum.agent.ToolError } {
    let path = text_argument(args, "path")
    let absolute = find_file(path, place)?.absolute
    let text = std.sys.Fs.read_text(absolute) catch {
        std.sys.IoError { kind, .. } => fail io_failure(std.sys.IoError { kind, path: absolute.clone() }, "read '$absolute'"),
        std.Malformed { .. } => fail serum.agent.ToolError { message: "Not a text file: $path" },
    }

    let code: u64 = 0
    let comments: u64 = 0
    let blank: u64 = 0
    for line in text.lines() {
        let line = line.trim()
        if line.is_empty() {
            blank += 1
        } else if line.starts_with("//") || line.starts_with("#") {
            comments += 1
        } else {
            code += 1
        }
    }
    let report = "$path, spun down:\nserum (comments): $comments\nblood (code): $code\nair (blank): $blank"
    serum.agent.AgentToolResult { content: [serum.ai.UserBlock.Text { text: report }] }
}
```

the top half is the declaration. three parts of it matter today:

- **`name`** is what the model calls and what you type after `--tools`.
- **`description`** is most of the sales pitch. it's how the model decides when to reach for your tool, so say
  what it does and what it gets wrong. ours owns up to missing comments at the end of a line.
- **`parameters`** is a [JSON Schema](https://json-schema.org). serum checks every call against it before
  your code runs, so a call without a `path` never gets to you.

`snippet` is the line that introduces your tool in the system prompt. `label` is a display name, and serum doesn't
show it yet. fill it in anyway, as the other tools do. its day will come.

the bottom half does the work. `text_argument`, `find_file`, `io_failure` and `schema` are helpers the other
tools already use. `find_file` handles relative paths, `~` and a few odd spellings, so you don't have to.

### the part where Blood is watching

look at the end of the function's first line:

```rust
needs { std.sys.Fs } fails { serum.agent.ToolError }
```

`needs` is what the function touches: files, and nothing else. `fails` is how it can go wrong.

these aren't comments. delete the `needs` part and run the tests in the next step, and Blood refuses to
build it:

```text
this call needs `std.sys.Fs`, which the enclosing definition does not hold
```

a tool can't quietly start using the network. it has to say so in writing first. put `needs` back when you've
finished being scolded.

`fails` works the same way. reading a file can go wrong in two ways: the disk says no, or the file isn't text.
Blood won't compile until you've dealt with both. that's why there's a line for photographs.

when you `fail`, the run doesn't stop. the model gets your message as the tool's answer and can try something
else, so write errors for a reader who can act on them.

## 2. test it without a model

make `packages/serum/tools/spin_tests.blood`:

```rust
namespace serum.tools

fn spun(args: str) -> str needs { std.sys.Fs } {
    shown(try spin_file(schema(args), Place { cwd: "/lab", home: "/home/me" }))
}

test "spin separates a file into its layers" {
    provide { std.sys.MemFs } {
        std.sys.Fs.make_dir_all("/lab")?
        std.sys.write_text("/lab/sample.blood", "// what it's for\nlet a = 1 // not a whole line\n\n  # indented\nlet b = 2\nlet c = 3\n")?
        assert spun(r#"{"path":"sample.blood"}"#) == "sample.blood, spun down:\nserum (comments): 2\nblood (code): 3\nair (blank): 1"
    }
}

test "spin says when the tube is missing" {
    provide { std.sys.MemFs } {
        std.sys.Fs.make_dir_all("/lab")?
        assert spun(r#"{"path":"gone.blood"}"#) == "error: ENOENT: no such file or directory, access '/lab/gone.blood'"
        std.sys.Fs.write_atomic("/lab/photo.jpg", [0xFF, 0xD8, 0xFF])?
        assert spun(r#"{"path":"photo.jpg"}"#) == "error: Not a text file: photo.jpg"
    }
}
```

`std.sys.MemFs` is a pretend disk. the tool asked for files, and the test decides which ones it gets. nothing
touches your real ones, and no model is involved, so it's free.

```sh
blood test -k spin
```

the last line should say `passed=2 failed=0`. the first run takes longer, because it's building everything
else too.

## 3. plug it in

the tool works and nobody knows it exists. two edits in `packages/serum/tools/builtin.blood` fix that.

add it to the list in `all_tools`, so it can be offered to the model:

```diff
-    for tool in [grep_tool(), find_tool(), ls_tool()] {
+    for tool in [grep_tool(), find_tool(), ls_tool(), spin_tool()] {
```

and add it to `execute`, so something happens when the model says yes:

```diff
             "write" => write_file(args, place)?,
+            "spin" => spin_file(args, place)?,
             other => fail serum.agent.ToolError { message: "Tool $other not found" },
```

you need both. with only the first, serum offers the model a tool and then tells it there's no such thing. the
tests you just wrote won't notice. the model will.

## 4. break something, on purpose

```sh
blood test -k "tool selection"
```

this fails, and it should. one test asks for every tool with `*` and checks the exact list it gets back. there's
a new one on it now. good test.

in `packages/serum/tool_selection.blood`, find the line with `"*,ls"` and add yours after `find`:

```diff
-        (ToolSelection { tools: .Some("*,ls"), exclude: "r*d,*i*e,code*" }, ["ls", "bash", "edit", "grep", "find", "tool_search"].to_vec()),
+        (ToolSelection { tools: .Some("*,ls"), exclude: "r*d,*i*e,code*" }, ["ls", "bash", "edit", "grep", "find", "spin", "tool_search"].to_vec()),
```

run it again and it passes.

## 5. hand it to a model

now you need a model, so set up [a gateway or a key](PROVIDERS.md) if you haven't. then, from the
repository's folder:

```sh
blood run serum.main -- run --tools spin \
    "Spin packages/serum/tools/ls.blood and tell me what settled."
```

`--tools spin` gives it your tool and takes away everything else, so it can't cheat with `bash`.

the model will put the answer in its own words. to see the call itself, ask for the events:

```sh
blood run serum.main -- run --mode json --tools spin \
    "Spin packages/serum/tools/ls.blood and tell me what settled." | grep tool_execution
```

```json
{"type":"tool_execution_start","toolCallId":"c1","toolName":"spin","args":{"path":"packages/serum/tools/ls.blood"}}
{"type":"tool_execution_end","toolCallId":"c1","toolName":"spin","result":{"content":[{"type":"text","text":"packages/serum/tools/ls.blood, spun down:\nserum (comments): 10\nblood (code): 117\nair (blank): 9"}]},"isError":false,"durationMs":0}
```

there it is. it asked, you answered. your numbers may differ, because that file keeps changing. so does everything
here.

## when it doesn't work

| What you see | What happened |
|---|---|
| the model says it has no such tool | it's missing from `all_tools`, or the name after `--tools` has a typo. serum skips names it doesn't know without a word |
| `Tool spin not found` | it's missing from `execute` |
| the model has the tool and ignores it | the description doesn't say when to use it. or name the tool in your prompt |
| `needs` or `fails` errors from Blood | it's right. it's annoying, but it's right |

## make it yours

- **keep it on.** `spin` only shows up when you ask for it. to add it to the usual tools for one run, use
  `--tools +spin`. to have it in every run and in `serum chat`, move `spin_tool()` from the list in `all_tools`
  to the one in `builtin_tools`. the tool selection test will have opinions again.
- **if it writes files,** add it to `changed_files` in `builtin.blood` too, so two calls can't write to the same
  file at once. copy what `write` does.
- **if it prints a lot,** cut the output. everything you return goes into the conversation, and you
  pay for it by the word. [`ls.blood`](../packages/serum/tools/ls.blood) shows how.
- **if it takes a while,** look at `signal`, so Ctrl-C works. [`ls.blood`](../packages/serum/tools/ls.blood) does
  that too.
- **if it needs the network,** that's a bigger job. the built-in tools aren't given it, so you'd be changing what
  serum's tools are allowed to touch.

a tool runs as you, with your permissions, and nobody is asked first. the model decides when. build
accordingly.

## can it go in serum?

maybe, and not first. serum is still [matching Pi](parity/README.md), and Pi has no centrifuge. keep yours in
your clone, and if you think everyone needs it,
[open an issue](https://github.com/sourceblender/serum/issues/new/choose) before a pull request.

if you'd like to build one we do need, [CONTRIBUTING.md](../CONTRIBUTING.md) says where to start. you've already
done the hard part.
