#!/usr/bin/env node
// Entry point. Do not change: the builder's test expects these three lines.
import { start } from "./runtime.mjs";
import { tools } from "./tools.mjs";
start(tools);
