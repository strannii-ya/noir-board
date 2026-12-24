"use strict";
// Noir Board • No remote assets, no modifications to Canvas files.
const {
  Plugin: ObsidianPlugin,
  PluginSettingTab,
  setIcon,
  Notice,
  Menu,
  Platform,
  FileView,
  getLanguage,
} = require("obsidian");

// Include Obsidian's mobile emulation as well as native phones and tablets.
const isMobileView = (doc) =>
  !!(
    Platform?.isMobile ||
    Platform?.isMobileApp ||
    doc?.body?.classList.contains("is-mobile")
  );

const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const randomStream = function (s) {
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};
const hashCode = function (s) {
  let n = 2166136261;
  for (let i = 0; i < s.length; i++)
    n = Math.imul(n ^ s.charCodeAt(i), 16777619);
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return (n ^ (n >>> 16)) >>> 0;
};
const make = function (parent, tag, cls) {
  const el = parent.ownerDocument.createElement(tag);
  el.className = cls;
  el.setAttribute("aria-hidden", "true");
  parent.appendChild(el);
  return el;
};
const setVar = function (el, k, value) {
  if (el.style.getPropertyValue(k) !== value) el.style.setProperty(k, value);
};
const setData = function (el, k, v) {
  if (el.dataset[k] !== v) el.dataset[k] = v;
};
