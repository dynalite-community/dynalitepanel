import gulp from "gulp";
import env from "../env.cjs";

import "./clean.js";
import "./compress.js";
import "./entry-html.js";
import "./gen-icons-json.js";
import "./rspack.js";
import "./translations.js";

gulp.task(
  "develop-dynalite",
  gulp.series(
    async () => {
      process.env.NODE_ENV = "development";
    },
    "clean-dynalite",
    "gen-icons-json",
    "gen-translations-metadata",
    "gen-index-dynalite-dev",
    "rspack-watch-dynalite",
  ),
);

gulp.task(
  "build-dynalite",
  gulp.series(
    async () => {
      process.env.NODE_ENV = "production";
    },
    "clean-dynalite",
    "ensure-dynalite-build-dir",
    "gen-icons-json",
    "gen-translations-metadata",
    "rspack-prod-dynalite",
    "gen-index-dynalite-prod",
    ...// Don't compress running tests
    (env.isTest() ? [] : ["compress-dynalite"]),
  ),
);
