const ui = () => "ui", left = 1, right = 2;
export default ui;
export { ui as "module.exports", left as "left-hand", right as "right hand" };
export * as "the whole" from "./other.mjs";
export { "gpt-5" as "gpt-5.1", "gpt-5" as plain, default as 'quoted "one"' } from "./other.mjs";
