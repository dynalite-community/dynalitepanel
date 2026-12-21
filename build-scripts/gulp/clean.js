import { deleteSync } from "del";
import gulp from "gulp";
import paths from "../paths.cjs";

gulp.task("clean-dynalite", async () => deleteSync([paths.dynalite_output_root]));
