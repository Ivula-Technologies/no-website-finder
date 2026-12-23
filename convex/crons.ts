import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
// Weekdays, 14:00-21:59 UTC: working hours across most of the US. Each run does one small thing.
crons.cron("autopilot", "*/15 14-21 * * 1-5", internal.autopilot.tick, {});
export default crons;
