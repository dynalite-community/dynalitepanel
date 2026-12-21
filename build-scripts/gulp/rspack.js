// Tasks to run rspack.

import log from "fancy-log";
import fs from "fs";
import gulp from "gulp";
import rspack from "@rspack/core";
import paths from "../paths.cjs";
import { createDynaliteConfig } from "../rspack.cjs";

const bothBuilds = (createConfigFunc, params) => [
  createConfigFunc({ ...params, latestBuild: true }),
  createConfigFunc({ ...params, latestBuild: false }),
];

const isWsl =
  fs.existsSync("/proc/version") &&
  fs.readFileSync("/proc/version", "utf-8").toLocaleLowerCase().includes("microsoft");

gulp.task("ensure-dynalite-build-dir", (done) => {
  if (!fs.existsSync(paths.dynalite_output_root)) {
    fs.mkdirSync(paths.dynalite_output_root, { recursive: true });
  }
  if (!fs.existsSync(paths.app_output_root)) {
    fs.mkdirSync(paths.app_output_root, { recursive: true });
  }
  done();
});

const doneHandler = () => (err, stats) => {
  if (err) {
    log.error(err.stack || err);
    if (err.details) {
      log.error(err.details);
    }
    return;
  }

  if (stats.hasErrors() || stats.hasWarnings()) {
    console.log(stats.toString("minimal"));
  }

  log(`Build done @ ${new Date().toLocaleTimeString()}`);
};

const prodBuild = (conf) =>
  new Promise((resolve, reject) => {
    // Because we pass a callback, rspack closes the compiler when done.
    rspack(conf, (err, stats) => {
      if (err) {
        reject(err);
      } else if (stats.hasErrors()) {
        reject(new Error(stats.toString("errors-only")));
      } else {
        if (stats.hasWarnings()) {
          console.log(stats.toString("minimal"));
        }
        log(`Build done @ ${new Date().toLocaleTimeString()}`);
        resolve();
      }
    });
  });

gulp.task("rspack-watch-dynalite", () => {
  // This command will run forever because we don't close compiler
  rspack(
    createDynaliteConfig({
      isProdBuild: false,
      latestBuild: true,
    }),
  ).watch({ ignored: /build/, poll: isWsl }, doneHandler());
});

gulp.task("rspack-prod-dynalite", () =>
  prodBuild(
    bothBuilds(createDynaliteConfig, {
      isProdBuild: true,
    }),
  ),
);
