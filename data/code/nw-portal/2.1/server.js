// Fictional demo code — never executed by ClockZero.
const express = require("express");

const app = express();

app.get("/redirect", (req, res) => {
  res.redirect(req.query.next);
});

module.exports = app;