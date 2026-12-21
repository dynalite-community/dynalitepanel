const path = require("path");

module.exports = {
  root_dir: path.resolve(__dirname, ".."),

  src_dir: path.resolve(__dirname, "../src"),

  build_dir: path.resolve(__dirname, "../dynalite_panel"),
  // Files Home Assistant's frontend source imports from its own build output
  upstream_build_dir: path.resolve(__dirname, "../homeassistant-frontend/build"),
  translations_src: path.resolve(__dirname, "../homeassistant-frontend/src/translations"),
  app_output_root: path.resolve(__dirname, "../dynalite_panel"),

  dynalite_dir: path.resolve(__dirname, ".."),
  dynalite_output_root: path.resolve(__dirname, "../dynalite_panel"),
  dynalite_output_latest: path.resolve(__dirname, "../dynalite_panel/frontend_latest"),
  dynalite_output_es5: path.resolve(__dirname, "../dynalite_panel/frontend_es5"),
  // Where core's panel.py serves dynalite_panel/ from
  dynalite_publicPath: "/dynalite_static",
};
