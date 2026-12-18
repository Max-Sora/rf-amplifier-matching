import {
	readFileSync as read,
	writeFileSync as write,
	mkdirSync,
	readdirSync,
} from "node:fs";
import { resolve, join } from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
process.chdir(import.meta.dirname);
const out = "docs/images",
	file = (_, n) => n,
	data = (_, n) => read(n, "utf8").replace(/^\uFEFF/, "");
const csv = (i, n) => {
	const [h, ...rows] = data(i, n).trim().split(/\r?\n/);
	const keys = h.split(",");
	return rows.map((r) =>
		Object.fromEntries(r.split(",").map((v, j) => [keys[j], v])),
	);
};
const col = (a, k) => a.map((x) => +x[k]),
	sum = (a, k) => col(a, k).reduce((s, x) => s + x, 0),
	min = (a, k) => Math.min(...col(a, k)),
	max = (a, k) => Math.max(...col(a, k));
const fmt = (x, d = 2) => Number(x).toFixed(d),
	f = (x) => +fmt(x),
	esc = (x) =>
		String(x)
			.replaceAll("&", "&amp;")
			.replaceAll("<", "&lt;")
			.replaceAll(">", "&gt;");
const navy = "#102a45",
	ink = "#183650",
	muted = "#475f76",
	teal = "#007866",
	blue = "#225bca",
	orange = "#bc430d",
	grid = "#d7e2ec",
	bg = "#f6f9fc",
	pale = "#e1f4ef",
	sand = "#fff0df",
	white = "#fff";
const rect = (x, y, w, h, c, r = 0) =>
	'<rect x="' +
	f(x) +
	'" y="' +
	f(y) +
	'" width="' +
	f(w) +
	'" height="' +
	f(h) +
	'" rx="' +
	r +
	'" fill="' +
	c +
	'"/>';
const txt = (x, y, s, size = 20, c = ink, w = 500, a = "start") =>
	'<text x="' +
	f(x) +
	'" y="' +
	f(y) +
	'" text-anchor="' +
	a +
	'" fill="' +
	c +
	'" font-size="' +
	size +
	'" font-weight="' +
	w +
	'">' +
	esc(s) +
	"</text>";
const mid = (x, y, s, size = 20, c = ink, w = 600) =>
	txt(x, y, s, size, c, w, "middle");
const line = (x, y, u, v, c = grid, w = 1, d = "") =>
	'<path stroke="' +
	c +
	'" stroke-width="' +
	f(w) +
	'" ' +
	(d ? 'stroke-dasharray="' + d + '"' : "") +
	' d="M' +
	f(x) +
	" " +
	f(y) +
	" L" +
	f(u) +
	" " +
	f(v) +
	'" />';
const dot = (x, y, r, c, stroke = white, w = 2) =>
	'<circle cx="' +
	f(x) +
	'" cy="' +
	f(y) +
	'" r="' +
	r +
	'" fill="' +
	c +
	'" stroke="' +
	stroke +
	'" stroke-width="' +
	w +
	'"/>';
const path = (pts, c, w = 4, d = "") =>
	'<polyline points="' +
	pts.map((p) => p.map(f).join(",")).join(" ") +
	'" fill="none" stroke="' +
	c +
	'" stroke-width="' +
	w +
	'" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="' +
	d +
	'"/>';
const svg = (s, w = 800, h = 480) =>
	'<svg xmlns="http://www.w3.org/2000/svg" width="' +
	w +
	'" height="' +
	h +
	'" viewBox="0 0 ' +
	w +
	" " +
	h +
	'" font-family="Arial, sans-serif">' +
	s +
	"</svg>";
const save = (n, s, h = 480) => write(join(out, n + ".svg"), svg(s, 800, h));
const frame = (title, scope, h = 480) =>
	rect(0, 0, 800, h, bg) +
	txt(30, 42, title, 28, navy, 700) +
	txt(30, 74, scope, 19, muted);
const legend = (x, y, c, s, d = "") =>
	line(x, y - 6, x + 34, y - 6, c, 5, d) + txt(x + 45, y, s, 20, c, 700);
const scale = (a, b, c, d) => (x) => c + ((x - a) * (d - c)) / (b - a);
function gridXY(X, Y, xs, ys, x1 = 92, x2 = 758, yt = 134, yb = 396) {
	return (
		xs
			.map(
				(x) => line(X(x), yt, X(x), yb) + mid(X(x), yb + 28, x, 19, muted, 500),
			)
			.join("") +
		ys
			.map(
				(y) =>
					line(x1, Y(y), x2, Y(y)) +
					txt(x1 - 12, Y(y) + 7, y, 19, muted, 500, "end"),
			)
			.join("")
	);
}
{
	const curves = ["focus", "wide"].map((n) => csv(6, "data/" + n + ".csv")),
		tol = csv(6, "data/tolerance.csv");
	assert.equal(tol.length, 500);
	const X = scale(400, 2000, 85, 750),
		Y = scale(-2, 24, 383, 134);
	let a = frame(
		"Gain versus bandwidth",
		"BFU520   /   Calculated transducer gain (dB)   ·   5 V, 10 mA nominal",
		525,
	);
	a +=
		rect(X(400), 134, X(500) - X(400), 249, sand) +
		gridXY(
			X,
			Y,
			[400, 800, 1200, 1600, 2000],
			[0, 5, 10, 15, 20],
			85,
			750,
			134,
			383,
		) +
		line(X(1900), 135, X(1900), 383, muted, 2, "5 5") +
		mid(X(1900), 120, "1.90 GHz", 19);
	for (const [i, d] of curves.entries()) {
		const c = i ? orange : blue,
			gt = +d.find((r) => r.MHz == 1900).GT_dB;
		assert.equal(fmt(gt), i ? "10.77" : "13.14");
		a +=
			legend(
				52 + i * 285,
				115,
				c,
				(i ? "Wide" : "Focus") + "   " + fmt(gt) + " dB",
				i ? "8 4" : "",
			) +
			path(
				d.map((r) => [X(r.MHz), Y(r.GT_dB)]),
				c,
				3,
				i ? "9 4" : "",
			);
		for (const r of d)
			a += dot(X(r.MHz), Y(r.GT_dB), r.MHz == 1900 ? 7 : 3.3, c, white, 1);
	}
	a +=
		mid(418, 447, "Frequency (MHz)", 20) +
		rect(27, 464, 746, 45, sand, 10) +
		mid(
			400,
			494,
			"400–500 MHz   /   Wide match has µ below 1 at sampled points",
			20,
			orange,
		);
	save("gain", a, 525);
	let b = frame(
		"Stability under component variation",
		"BFU520   /   ±5% component variation   ·   250 trials per network",
	);
	const T = scale(0, 249, 106, 753),
		L = scale(0.7, 1.2, 393, 137);
	b +=
		rect(106, L(1), 647, 393 - L(1), sand) +
		gridXY(
			T,
			L,
			[0, 50, 100, 150, 200, 249],
			[0.7, 0.8, 0.9, 1, 1.1, 1.2],
			106,
			753,
			137,
			393,
		) +
		line(106, L(1), 753, L(1), orange, 2, "7 5");
	for (const [i, n] of ["focus", "wide"].entries()) {
		const rows = tol.filter((r) => r.design === n),
			c = i ? orange : blue,
			count = rows.filter((r) => r.min_mu < 1).length;
		assert.equal(count, i ? 250 : 19);
		assert.ok(min(rows, "min_mu") > 0.7 && max(rows, "min_mu") < 1.2);
		b += legend(
			37 + i * 380,
			114,
			c,
			(i ? "Wide" : "Focus") + "   " + count + " / 250 below 1",
		);
		for (const r of rows)
			b += dot(T(+r.trial), L(+r.min_mu), 2.9, c, "none", 0);
	}
	b += mid(420, 464, "Trial index   /   Minimum µ across 400–2000 MHz", 20);
	save("stability", b);
	const p = csv(6, "data/power.csv").filter((r) => r.factor === "1"),
		comp = csv(6, "data/compression.csv");
	assert.equal(p.length, 102);
	let s = frame(
		"A separate compression experiment",
		"BC337-25   /   ngspice   ·   1 MHz   ·   Gain (dB) vs available input power",
	);
	const U = scale(-35, 15, 84, 750),
		V = scale(-1, 17, 389, 146);
	s += gridXY(
		U,
		V,
		[-35, -25, -15, -5, 5, 15],
		[0, 5, 10, 15],
		84,
		750,
		146,
		389,
	);
	for (const [i, r] of comp.entries()) {
		const c = i ? orange : blue,
			pts = p
				.filter((q) => q.vbias_V === r.bias_V)
				.map((q) => [U(+q.available_dBm), V(+q.gain_dB)]);
		s +=
			path(pts, c, 3, i ? "9 5" : "") +
			dot(U(+r.P1_in_avail_dBm), V(+r.low_gain_dB - 1), 6, c) +
			legend(
				38 + i * 380,
				116,
				c,
				r.bias_V + " V   /   " + fmt(r.P1_out_dBm) + " dBm out",
				i ? "8 4" : "",
			);
	}
	s += mid(
		420,
		455,
		"Available input (dBm)   ·   Dots mark interpolated P1dB",
		20,
	);
	save("compression", s);
}
