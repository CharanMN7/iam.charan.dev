package main

import "math"

func scenes() []Scene {
	return []Scene{sitter(false), sitter(true), design(), software(), hardware(), ai(), business(), communities(), education(), japanese(), charandev()}
}

// glow: a bright spot at (x, y) falling to the edge colour.
func glow(x, y, r float64, core, mid, edge uint32) func(float64, float64) V {
	a, b, c := hex(core), hex(mid), hex(edge)
	return func(u, v float64) V {
		d := math.Hypot((u-x)*.86, v-y) / r
		return a.Lerp(b, 1-math.Exp(-d*d*2.6)).Lerp(c, smooth(.35, 1.5, d))
	}
}

func world(name string, tint, core, mid, edge uint32, p Pose, parts ...Part) Scene {
	m := hex(mid)
	return Scene{
		Name: name, W: 1800, H: 1200, Eye: V{0, 1.12, 6.4}, Aim: V{0, .93, 0}, Fov: 21,
		Parts: append(Body(p, dark(tint, .5)), parts...),
		Sky:   glow(.05, .15, 1.15, core, mid, edge), Floor: true, FloorC: m.Mul(.55), Shine: .22, Haze: .07, Grain: .012,
		Amb: m.Mul(.22), Rim: hex(core).Lerp(m, .35).Mul(.9),
		Lights: []Light{
			{V{-.6, .6, -.8}.Unit(), hex(core).Mul(3.6), .12},
			{V{.75, .45, -.7}.Unit(), hex(core).Mul(2.8), .12},
			{V{.2, .8, .8}.Unit(), m.Mul(.35), .3},
		},
	}
}

func prop(c uint32, k float64, s ...Shape) Part {
	return Part{M: Mat{C: hex(c).Mul(k), Gloss: .35}, S: s}
}
func lit(c uint32, k float64, s ...Shape) Part { return Part{M: Mat{Glow: hex(c).Mul(k)}, S: s} }

// Drawing a big curve on a sheet taller than he is.
func design() Scene {
	p := Standing(.20, .14, -70)
	p.Yaw, p.HYaw, p.HPitch, p.Pitch = 6, 4, -8, -2
	p.R = Hand{At: V{-.27, 1.50, -.03}, Dir: V{-1, .30, -.45}, Palm: V{-.2, -.5, -1}, Curl: .3, Grip: 1, Pole: V{.2, -1, .5}}
	p.L = Hand{At: V{.24, 1.00, .36}, Dir: V{-.5, -.9, .1}, Palm: V{.6, 0, -1}, Curl: .5, Pole: V{1, -.2, .6}}
	sheet := World(V{-.62, 1.06, -.28}).Turn(12, 0, 0)
	pts := []V{}
	for i := 0; i <= 40; i++ {
		t := float64(i) / 40
		b := func(a, b, c, d float64) float64 {
			u := 1 - t
			return u*u*u*a + 3*u*u*t*b + 3*u*t*t*c + t*t*t*d
		}
		pts = append(pts, sheet.P(b(-.44, -.40, -.02, .24), b(-.55, .75, -.35, .50), .016))
	}
	curve := lit(0x7a120c, .5)
	for i := 1; i < len(pts); i++ {
		curve.S = append(curve.S, Cone(pts[i-1], pts[i], .008, .008))
	}
	arm := lit(0x7a120c, .6, Cone(sheet.P(-.44, -.55, .016), sheet.P(-.41, .33, .016), .0035, .0035), Cone(sheet.P(.24, .50, .016), sheet.P(.08, -.10, .016), .0035, .0035),
		Ball(sheet.P(-.41, .33, .016), .017), Ball(sheet.P(.08, -.10, .016), .017),
		Box(sheet.At(-.44, -.55, .016), .02, .02, .006, .001), Box(sheet.At(.24, .50, .016), .02, .02, .006, .001))
	tip := V{-.395, 1.565, -.115}
	return world("design", 0x8c1d14, 0xfff0e8, 0xf25a40, 0x8a1610, p,
		lit(0xffd9cc, .86, Box(sheet, .56, .82, .010, .004)), curve, arm,
		prop(0x40100c, .4, Cone(sheet.P(-.38, -.8, -.02), sheet.P(-.46, -1.05, .12), .012, .012), Cone(sheet.P(.38, -.8, -.02), sheet.P(.46, -1.05, .12), .012, .012), Cone(sheet.P(0, .3, -.03), sheet.P(0, -1.05, -.55), .012, .012)),
		prop(0x30100c, .4, Cone(tip, tip.Add(V{.12, .03, .10}), .0035, .006)))
}

func chair(f Frame, h float64, m uint32) Part {
	c := prop(m, .25, Box(f.At(0, h, 0), .21, .018, .20, .012), Box(f.At(0, h+.40, -.215).Turn(0, -8, 0), .19, .13, .012, .01))
	for _, a := range [][2]float64{{1, 1}, {-1, 1}, {1, -1}, {-1, -1}} {
		c.S = append(c.S, Cone(f.P(a[0]*.17, h, a[1]*.16), f.P(a[0]*.20, 0, a[1]*.20), .013, .011))
	}
	c.S = append(c.S, Cone(f.P(.17, h, -.18), f.P(.17, h+.45, -.23), .012, .011), Cone(f.P(-.17, h, -.18), f.P(-.17, h+.45, -.23), .012, .011))
	return c
}

// At a desk, the screen lighting his face.
func software() Scene {
	f := World(V{-.36, 0, 0}).Turn(76, 0, 0)
	p := Pose{Hips: f.P(0, .56, 0), HipYaw: 76, HipPitch: 5, Pitch: 10, HPitch: 4, Yaw: 2,
		L:  Hand{At: f.P(.10, .785, .50), Dir: f.D(-.2, -.12, 1), Palm: f.D(0, -1, -.1), Curl: .32, Pole: f.D(.7, -.8, -.3)},
		R:  Hand{At: f.P(-.10, .785, .50), Dir: f.D(.2, -.12, 1), Palm: f.D(0, -1, -.1), Curl: .32, Pole: f.D(-.7, -.8, -.3)},
		FL: Foot{At: f.P(.13, .082, .50), Dir: f.D(.15, 0, 1), Pole: f.D(.1, .8, 1)},
		FR: Foot{At: f.P(-.12, .082, .20), Dir: f.D(-.15, 0, 1), Pole: f.D(-.1, .8, 1)}}
	d := f.At(0, .735, .78)
	desk := prop(0x0c2350, .35, Box(d, .62, .016, .40, .008))
	for _, a := range [][2]float64{{1, 1}, {-1, 1}, {1, -1}, {-1, -1}} {
		desk.S = append(desk.S, Cone(d.P(a[0]*.56, 0, a[1]*.34), d.P(a[0]*.56, -.735, a[1]*.36), .015, .012))
	}
	lap := d.At(0, .026, -.12)
	scr := lap.At(0, .115, .135).Turn(0, -16, 0)
	mug := d.At(-.40, .062, -.05)
	return world("software", 0x173f94, 0xeaf5ff, 0x3b82ee, 0x0c2c80, p, chair(f, .445, 0x0c2350), desk,
		prop(0x9fb9e6, .28, Box(lap, .165, .008, .115, .006)), prop(0x9fb9e6, .22, Box(scr, .165, .108, .005, .004)),
		lit(0xffffff, 1.5, Box(scr.At(0, 0, -.0065), .155, .098, .001, .0005)),
		prop(0xc9dcff, .3, Tube(mug, .038, .046, .006), Ring(mug.At(-.04, 0, 0).Turn(0, 0, 0), .024, .006)))
}

// Over a bench with an iron in his hand.
func hardware() Scene {
	p := Standing(-.04, -.34, 14)
	p.HipPitch, p.Pitch, p.HPitch, p.HYaw = 10, 22, 14, -10
	p.R = Hand{At: V{-.20, 1.045, .10}, Dir: V{.62, -.42, .55}, Palm: V{.7, -.3, -.6}, Curl: .35, Grip: 1, Pole: V{-1, -.3, -.2}}
	p.L = Hand{At: V{.22, .985, .16}, Dir: V{-.85, -.12, .35}, Palm: V{-.3, -1, 0}, Curl: .45, Pole: V{1, -.3, -.2}}
	b := World(V{0, .90, .20})
	bench := prop(0x4a2a05, .35, Box(b, .98, .024, .33, .008))
	for _, a := range [][2]float64{{1, 1}, {-1, 1}, {1, -1}, {-1, -1}} {
		bench.S = append(bench.S, Box(b.At(a[0]*.90, -.46, a[1]*.26), .028, .45, .028, .006))
	}
	bench.S = append(bench.S, Box(b.At(0, -.62, 0), .90, .014, .26, .006))
	pcb := b.At(.03, .055, .02).Turn(8, 14, 0)
	chips := prop(0x2a1a05, .3, Box(pcb.At(-.05, .012, .01), .026, .008, .026, .002), Box(pcb.At(.045, .012, -.03), .016, .007, .010, .002), Box(pcb.At(.05, .014, .03), .010, .012, .010, .002))
	tip := pcb.P(-.018, .014, .03)
	scope := b.At(.66, .135, -.08).Turn(-24, 0, 0)
	wave := lit(0xfff6d8, 1.5)
	for i := 0; i < 30; i++ {
		y := func(i int) float64 { return .032 * math.Sin(float64(i)*.52) }
		wave.S = append(wave.S, Cone(scope.P(-.125+float64(i)*.0062, .015+y(i), .083), scope.P(-.125+float64(i+1)*.0062, .015+y(i+1), .083), .0022, .0022))
	}
	base := b.P(-.70, .03, -.12)
	el, hd := b.P(-.80, .56, -.14), b.P(-.34, .80, -.06)
	lamp := prop(0x4a2a05, .35, Tube(World(base), .075, .012, .005), Cone(base, el, .010, .010), Cone(el, hd, .010, .010), Ball(el, .019))
	shade := Aim(hd, V{.42, -1, .12}, V{0, 0, 1})
	parts := []Part{bench, prop(0x3c7a2c, .35, Box(pcb, .105, .005, .075, .002)), chips, lamp,
		prop(0x4a2a05, .4, Cone(shade.P(0, 0, -.02), shade.P(0, 0, .07), .035, .075)), lit(0xfff6d8, 2.2, Ball(shade.P(0, 0, .105), .045)),
		prop(0x3a2208, .4, Box(scope, .20, .115, .078, .012)), lit(0x5a3a08, .8, Box(scope.At(-.035, .015, .078), .105, .075, .003, .002)), wave,
		prop(0x2a1a08, .5, Cone(tip.Add(V{-.055, .075, -.03}), tip.Add(V{-.15, .20, -.075}), .0085, .011)), prop(0xe8d8b8, .5, Cone(tip, tip.Add(V{-.055, .075, -.03}), .0018, .004)),
		prop(0x4a2a05, .35, Tube(b.At(-.46, .055, .08), .042, .032, .004), Tube(b.At(.36, .045, .12), .05, .012, .004))}
	s := world("hardware", 0x7a4a08, 0xfff8e2, 0xf2b02a, 0x8a4c06, p, parts...)
	return s
}

// Reaching into a cloud of joined points.
func ai() Scene {
	p := Standing(-.52, 0, 68)
	p.HPitch, p.HYaw, p.Pitch = -14, 0, -3
	p.L = Hand{At: V{-.06, 1.44, -.02}, Dir: V{1, .22, 0}, Palm: V{.1, -1, .3}, Curl: .18, Pole: V{0, -1, .3}}
	c := V{.62, 1.24, -.12}
	var pts []V
	n := 46
	for i := 0; i < n; i++ {
		y := 1 - 2*(float64(i)+.5)/float64(n)
		r, a := math.Sqrt(1-y*y), float64(i)*2.39996
		k := .56 + .10*math.Sin(float64(i)*12.9)
		pts = append(pts, c.Add(V{r * math.Cos(a) * k, y * k, r * math.Sin(a) * k}))
	}
	for i := 0; i < 12; i++ {
		a, b := float64(i)*2.39996, float64(i)*1.7
		pts = append(pts, c.Add(V{.27 * math.Cos(a) * math.Cos(b), .27 * math.Sin(b), .27 * math.Sin(a) * math.Cos(b)}))
	}
	var parts []Part
	nodes, wires := []Shape{}, []Shape{}
	for i, a := range pts {
		nodes = append(nodes, Ball(a, .013+.012*math.Abs(math.Sin(float64(i)*5.1))))
		for j := i + 1; j < len(pts); j++ {
			if d := a.Sub(pts[j]).Len(); d < .335 {
				wires = append(wires, Cone(a, pts[j], .0026, .0026))
			}
		}
	}
	for i := 0; i < len(nodes); i += 8 {
		parts = append(parts, lit(0xf2fffb, 1.25, nodes[i:min(i+8, len(nodes))]...))
	}
	for i := 0; i < len(wires); i += 8 {
		parts = append(parts, prop(0x0a4a46, .6, wires[i:min(i+8, len(wires))]...))
	}
	return world("ai", 0x0a5a55, 0xeefffa, 0x1fae9b, 0x064a48, p, parts...)
}

// Going up, a folder under one arm.
func business() Scene {
	y := func(i int) float64 { return .17 * float64(i) }
	f := World(V{0, y(2) + .02, 0}).Turn(80, 0, 0)
	p := Pose{Hips: V{.02, y(2) + 1.0, 0}, HipYaw: 80, HipPitch: 7, Pitch: 3, HPitch: -10, Yaw: -8,
		L:  Hand{At: f.P(.23, .98, -.16), Dir: f.D(0, -.75, .55), Palm: f.D(-1, 0, 0), Curl: .55, Pole: f.D(.4, 0, -1)},
		R:  Hand{At: f.P(-.22, .93, .20), Dir: f.D(.15, -.75, .6), Palm: f.D(1, 0, 0), Curl: .45, Pole: f.D(-.4, 0, -1)},
		FL: Foot{At: V{.38, y(4) + .082, .10}, Dir: V{1, 0, .1}, Pole: V{1, .5, .1}},
		FR: Foot{At: V{-.30, y(1) + .135, -.10}, Dir: V{1, -.28, -.05}, Pole: V{1, .3, 0}}}
	steps := []Part{}
	for i := 0; i < 9; i++ {
		x := -.98 + float64(i)*.35 - .02
		h := y(i-1) + .17
		steps = append(steps, prop(0x5a1030, .30, Box(World(V{x, h/2 - .085, 0}), .166, math.Max(.03, h/2+.085-.085), .42, .006)))
	}
	fold := Aim(f.P(.262, 1.02, -.05), f.D(0, .10, 1), V{0, 1, 0})
	s := world("business", 0x6a1236, 0xfff0f4, 0xcf3f70, 0x560e2e, p, append(steps, prop(0xf6d6e0, .5, Box(fold, .010, .115, .165, .004)))...)
	s.Eye, s.Aim = V{0, 1.25, 7.2}, V{.06, 1.10, 0}
	s.Fov = 22
	return s
}

// On a low stage, one arm open to a room of heads.
func communities() Scene {
	p := Standing(.02, 0, -16)
	p.Hips.Y += .12
	p.FL.At.Y += .12
	p.FR.At.Y += .12
	p.FL.At.X += .06
	p.HYaw, p.HPitch, p.Yaw = -4, 2, -6
	p.R = Hand{At: V{-.13, 1.545, .235}, Dir: V{.35, .9, -.1}, Palm: V{.5, 0, -1}, Curl: .82, Pole: V{-.8, -1, .2}}
	p.L = Hand{At: V{.60, 1.42, .16}, Dir: V{.8, .45, .25}, Palm: V{-.2, .5, 1}, Curl: .12, Pole: V{.3, -1, -.1}}
	mic := V{-.085, 1.60, .215}
	parts := []Part{prop(0x2a1a5a, .3, Box(World(V{0, .06, 0}), 1.5, .06, .55, .01)),
		prop(0x1a1038, .4, Cone(mic, mic.Add(V{-.045, -.15, .02}), .012, .010)), prop(0x8070c0, .4, Ball(mic.Add(V{.006, .022, -.004}), .024))}
	for i := 0; i < 15; i++ {
		x := -1.54 + float64(i)*.22 + .05*math.Sin(float64(i)*7.3)
		z := 1.55 + .28*float64(i%2) + .05*math.Sin(float64(i)*3.1)
		h := .34 + .055*math.Sin(float64(i)*5.7)
		c := V{x, h, z}
		w := World(c)
		parts = append(parts, Part{K: .05, M: Mat{C: hex(0x3a2a7a).Mul(.10), Gloss: .1}, S: []Shape{Egg(w, .072, .098, .088), Cone(c.Sub(V{0, .06, 0}), c.Sub(V{0, .14, 0}), .050, .058), Cone(c.Add(V{-.125, -.205, 0}), c.Add(V{.125, -.205, 0}), .062, .062), Egg(w.At(0, -.33, 0), .19, .2, .11), Egg(w.At(.02*math.Sin(float64(i)*9), .025, -.012), .080+.012*math.Abs(math.Sin(float64(i)*4)), .088+.018*math.Abs(math.Sin(float64(i)*2.3)), .092)}})
	}
	return world("communities", 0x3a2a86, 0xf6f1ff, 0x8266e0, 0x2a1a72, p, parts...)
}

// Showing how something works on a board.
func education() Scene {
	p := Standing(.52, .16, -24)
	p.HYaw, p.HPitch, p.Yaw = 22, -4, -4
	p.R = Hand{At: V{-.02, 1.35, -.02}, Dir: V{-1, .02, -.35}, Palm: V{-.2, -.4, 1}, Curl: .3, Grip: 1, Pole: V{-.1, -1, .3}}
	p.L = Hand{At: V{.68, 1.03, .42}, Dir: V{-.35, .25, 1}, Palm: V{-.2, 1, 0}, Curl: .25, Pole: V{1, -.6, -.4}}
	b := World(V{-.42, 1.18, -.42}).Turn(4, 0, 0)
	ln := func(a, c [2]float64) Shape { return Cone(b.P(a[0], a[1], .026), b.P(c[0], c[1], .026), .0055, .0055) }
	const r = .37
	on := func(deg float64) [2]float64 {
		s, c := math.Sincos(deg * math.Pi / 180)
		return [2]float64{-.26 + r*c, r * s}
	}
	A, B, C := on(16), on(196), on(118)
	return world("education", 0x1f5a22, 0xf8ffe9, 0x5cb246, 0x17501e, p,
		prop(0x123a18, .55, Box(b, .84, .50, .018, .006)), prop(0xd8e8b8, .35, Box(b.At(0, .51, 0), .86, .016, .026, .006), Box(b.At(0, -.51, .01), .86, .016, .040, .006), Box(b.At(.85, 0, 0), .016, .52, .026, .006), Box(b.At(-.85, 0, 0), .016, .52, .026, .006)),
		lit(0xf6ffe6, 1.0, ln(A, B), ln(B, C), ln(C, A), Ring(b.At(-.26, 0, .026), r, .0055), Ball(b.P(A[0], A[1], .026), .014), Ball(b.P(B[0], B[1], .026), .014), Ball(b.P(C[0], C[1], .026), .014), Ball(b.P(-.26, 0, .026), .009)),
		prop(0x2a4a20, .4, Cone(b.P(-.70, -.5, -.02), b.P(-.76, -1.18, .16), .014, .014), Cone(b.P(.70, -.5, -.02), b.P(.76, -1.18, .16), .014, .014), Cone(b.P(-.70, -.4, -.02), b.P(-.74, -1.18, -.35), .014, .014), Cone(b.P(.70, -.4, -.02), b.P(.74, -1.18, -.35), .014, .014)),
		prop(0xffffff, .8, Cone(V{-.17, 1.345, -.09}, V{-.225, 1.335, -.12}, .006, .006)))
}

// Kneeling at a low table, one brush stroke at a time.
func japanese() Scene {
	f := World(V{-.16, .02, -.18}).Turn(38, 0, 0)
	p := Pose{Hips: f.P(0, .275, -.06), HipYaw: 38, HipPitch: 8, Pitch: 16, HPitch: 16, Yaw: 4,
		R:  Hand{At: f.P(-.07, .585, .50), Dir: f.D(.35, -.55, .75), Palm: f.D(.9, .1, -.2), Curl: .4, Grip: 1, Pole: f.D(-1, -.2, -.3)},
		L:  Hand{At: f.P(.20, .405, .42), Dir: f.D(-.55, -.05, .85), Palm: f.D(0, -1, 0), Curl: .15, Pole: f.D(1, -.3, -.3)},
		FL: Foot{At: f.P(.085, .085, -.21), Dir: f.D(.1, -.75, -.75), Pole: f.D(.35, .15, 1)},
		FR: Foot{At: f.P(-.085, .085, -.21), Dir: f.D(-.1, -.75, -.75), Pole: f.D(-.35, .15, 1)}}
	t := f.At(0, .315, .66)
	tab := prop(0x1c2340, .3, Box(t, .44, .014, .25, .006))
	for _, a := range [][2]float64{{1, 1}, {-1, 1}, {1, -1}, {-1, -1}} {
		tab.S = append(tab.S, Box(t.At(a[0]*.40, -.160, a[1]*.21), .015, .155, .015, .004))
	}
	tip := f.P(.0, .345, .66)
	parts := []Part{tab, lit(0xffffff, .95, Box(t.At(.02, .021, 0), .15, .002, .20, .001)),
		prop(0x10142a, .4, Cone(tip, tip.Add(f.D(-.012, .055, -.012)), .003, .011)), prop(0x8a6a40, .4, Cone(tip.Add(f.D(-.012, .055, -.012)), tip.Add(f.D(-.062, .29, -.06)), .0085, .0075)),
		prop(0x10142a, .3, Box(t.At(-.28, .032, .02), .05, .014, .075, .006)),
		prop(0x5a1f2a, .5, Box(f.At(0, .012, .08), .33, .034, .34, .03))}
	for i := 0; i < 3; i++ { // practice sheets on the wall, squared for characters
		s := World(V{.30 + float64(i)*.46, 1.20 - .05*float64(i%2), -.75}).Turn(-6, 0, 0)
		parts = append(parts, lit(0xffffff, .98, Box(s, .185, .40, .003, .001)))
		g := lit(0xa9b4dc, .75)
		for r := -3; r <= 3; r++ {
			g.S = append(g.S, Cone(s.P(-.155, float64(r)*.116, .005), s.P(.155, float64(r)*.116, .005), .0018, .0018))
		}
		for c := -1; c <= 1; c++ {
			g.S = append(g.S, Cone(s.P(float64(c)*.155, -.348, .005), s.P(float64(c)*.155, .348, .005), .0018, .0018))
		}
		parts = append(parts, g)
	}
	s := world("japanese", 0x1c2650, 0xffffff, 0xd3daf0, 0x5565a4, p, parts...)
	s.Eye, s.Aim, s.Fov = V{0, .95, 5.6}, V{.06, .63, 0}, 18.5
	s.Rim = hex(0xffffff).Mul(.6)
	return s
}

// Everything at once: hands in pockets, four windows open.
func charandev() Scene {
	p := Standing(0, .25, -8)
	p.HYaw, p.HPitch = 8, -3
	p.L = Hand{At: V{.215, .93, .33}, Dir: V{-.12, -1, .12}, Palm: V{-1, 0, 0}, Curl: .6, Pole: V{.55, 0, -1}}
	p.R = Hand{At: V{-.225, .93, .27}, Dir: V{.12, -1, .12}, Palm: V{1, 0, 0}, Curl: .6, Pole: V{-.55, 0, -1}}
	var parts []Part
	for _, w := range []struct {
		x, y, z, a, b, t float64
		c                uint32
	}{{-.78, 1.42, -.5, .46, .32, 10, 0xe5473b}, {.80, 1.52, -.55, .42, .27, -10, 0x3b82f6}, {-.86, .66, -.3, .34, .23, 12, 0x3fae58}, {.80, .80, -.35, .44, .28, -12, 0xf5bf2c}} {
		f := World(V{w.x, w.y, w.z}).Turn(w.t, 0, 0)
		parts = append(parts, lit(w.c, .85, Box(f, w.a, w.b, .010, .008)), lit(0xfff6e8, .75, Box(f.At(0, -.028, .011), w.a-.022, w.b-.050, .004, .003)),
			lit(w.c, .30, Box(f.At(-w.a*.45, -.028, .017), w.a*.32, w.b*.52, .002, .001), Box(f.At(w.a*.36, .03, .017), w.a*.38, .012, .002, .001), Box(f.At(w.a*.30, -.03, .017), w.a*.32, .008, .002, .001), Box(f.At(w.a*.34, -.075, .017), w.a*.36, .008, .002, .001)))
	}
	s := world("charandev", 0x4a4038, 0xffe9d0, 0x5a4a3e, 0x120e0c, p, parts...)
	s.Sky = glow(0, .16, .98, 0xf4dcc0, 0x4a3a30, 0x0e0b0a)
	s.FloorC = hex(0x241c18)
	s.Amb = hex(0x2a221c).Mul(.5)
	return s
}
