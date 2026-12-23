import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
// Each run does one small thing.
crons.interval("autopilot", { minutes: 5 }, internal.autopilot.tick, {});
export default crons;
