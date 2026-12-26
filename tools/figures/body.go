package main

import "math"

// One person, 1.75 m, posed by where hands and feet are. Nobody's likeness:
// no face beyond a profile, because he is always against the light.

type Hand struct {
	At   V       // wrist
	Dir  V       // where the fingers point
	Palm V       // where the palm faces
	Curl float64 // 0 flat, 1 fist
	Pole V       // which way the elbow goes
	Grip float64 // 1: a pinch, as holding a pen
}
type Foot struct {
	At   V // ankle
	Dir  V // where the toes point
	Pole V // which way the knee goes
}
type Pose struct {
	Hips                V
	HipYaw, HipPitch    float64
	Yaw, Pitch, Roll    float64 // chest, over the hips
	HYaw, HPitch, HRoll float64 // head, over the chest
	L, R                Hand    // his left and right
	FL, FR              Foot
}

type Look struct{ Skin, Hair, Top, Legs, Shoes Mat }

func bend(a, c V, l1, l2 float64, pole V) V {
	d := c.Sub(a)
	n := d.Len()
	if n > (l1+l2)*.999 {
		n = (l1 + l2) * .999
	}
	u := d.Unit()
	x := (l1*l1 - l2*l2 + n*n) / (2 * n)
	h := math.Sqrt(math.Max(0, l1*l1-x*x))
	side := pole.Sub(u.Mul(pole.Dot(u))).Unit()
	return a.Add(u.Mul(x)).Add(side.Mul(h))
}

func reach(a, c V, l float64) V {
	d := c.Sub(a)
	if d.Len() > l {
		return a.Add(d.Unit().Mul(l))
	}
	return c
}

func hand(h Hand, wrist V, m Mat, left bool) Part {
	dir := h.Dir.Unit()
	palm := h.Palm.Sub(dir.Mul(h.Palm.Dot(dir))).Unit()
	side := palm.Cross(dir) // towards the thumb for his right hand
	if left {
		side = side.Mul(-1)
	}
	f := Frame{wrist, side, dir, palm}
	g := Part{K: .014, M: m}
	g.S = append(g.S, Egg(f.At(0, .045, 0), .038, .054, .017), Cone(wrist.Sub(dir.Mul(.02)), f.P(0, .02, 0), .025, .026))
	for i := 0; i < 4; i++ {
		x := .028 - float64(i)*.0185
		l := []float64{.040, .045, .042, .033}[i]
		c := h.Curl
		if h.Grip > 0 && i > 0 {
			c = math.Max(c, .55+.12*float64(i))
		}
		a := f.P(x, .085, 0)
		t1 := c * 1.35
		b := a.Add(f.D(0, math.Cos(t1), math.Sin(t1)).Mul(l))
		t2 := t1 + c*1.6
		e := b.Add(f.D(0, math.Cos(t2), math.Sin(t2)).Mul(l * .95))
		g.S = append(g.S, Cone(a, b, .0098, .0088), Cone(b, e, .0088, .0072))
	}
	th := f.P(.030, .022, .006)
	t1 := th.Add(f.D(.72-.3*h.Curl, .62, .30+.5*h.Curl).Unit().Mul(.042))
	t2 := t1.Add(f.D(.35-.7*h.Curl, .85, .25+.5*h.Curl).Unit().Mul(.034))
	g.S = append(g.S, Cone(th, t1, .0145, .011), Cone(t1, t2, .011, .0085))
	return g
}

func (q Pose) Head() Frame {
	_, _, _, h := q.frames()
	return h
}

func (q Pose) frames() (hips, chest Frame, neck V, head Frame) {
	hips = World(q.Hips).Turn(q.HipYaw, q.HipPitch, 0)
	mid := hips.P(0, .12, 0)
	chest = hips
	chest = chest.Turn(q.Yaw, q.Pitch, q.Roll)
	chest.O = mid.Add(chest.Y.Mul(.20)).Add(hips.Y.Mul(.01))
	neck = chest.P(0, .175, -.012)
	head = chest.Turn(q.HYaw, q.HPitch, q.HRoll)
	head.O = neck.Add(chest.Y.Mul(.045)).Add(chest.Z.Mul(.012)).Add(head.Y.Mul(.045)).Add(head.Y.Mul(.10)).Add(head.Z.Mul(.012))
	return
}

func Body(q Pose, k Look) []Part {
	hips, chest, neck, head := q.frames()
	mid := hips.P(0, .12, 0)
	var out []Part

	// Head: skull, jaw, chin, nose, ears; hair as a cap cut along the hairline.
	sk := head
	out = append(out, Part{K: .03, M: k.Skin, S: []Shape{
		Egg(sk.At(0, .018, -.006), .076, .098, .094),
		Egg(sk.At(0, -.048, .024), .054, .066, .060),
		Ball(sk.P(0, -.094, .058), .020),
	}}, Part{K: .012, M: k.Skin, S: []Shape{
		Cone(sk.P(0, .004, .088), sk.P(0, -.026, .104), .007, .012),
		Egg(sk.At(.076, -.012, -.004).Turn(0, 0, -8), .011, .030, .018),
		Egg(sk.At(-.076, -.012, -.004).Turn(0, 0, 8), .011, .030, .018),
	}}, Part{K: .03, M: k.Skin, S: []Shape{
		Cone(neck.Sub(chest.Y.Mul(.03)), sk.P(0, -.055, -.018), .058, .052),
	}})
	hp := sk.P(0, .058, .098)
	hn := sk.D(0, -.84, .54).Unit()
	out = append(out, Part{K: .03, M: k.Hair, Cut: true, CutP: hp, CutN: hn, CutK: .012, Rough: .0045, Freq: 95, S: []Shape{
		Egg(sk.At(0, .036, -.014), .085, .098, .104),
		Egg(sk.At(.012, .092, .030), .060, .040, .062),
	}})

	// A loose hooded top: sloping shoulders, the hood down behind the neck, a hem over the belt.
	sh := func(s float64) V { return chest.P(s*.168, .118, -.004) }
	L, R := sh(1), sh(-1)
	nk := neck.Add(chest.Y.Mul(.004))
	low := Frame{mid, hips.X, hips.Y.Lerp(chest.Y, .5).Unit(), hips.Z.Lerp(chest.Z, .5).Unit()}
	top := Part{K: .05, M: k.Top, Rough: .0025, Freq: 24, Cut: true, CutP: hips.P(0, -.055, 0), CutN: hips.Y.Mul(-1), CutK: .012, S: []Shape{
		Egg(chest.At(0, .01, .002), .166, .190, .124),
		Cone(nk, L, .058, .054), Cone(nk, R, .058, .054),
		Egg(low, .166, .200, .134),
		Egg(hips.At(0, .0, 0), .180, .150, .146),
	}}
	arm := func(s V, h Hand, left bool) {
		w := reach(s, h.At, .538)
		e := bend(s, w, .285, .255, h.Pole)
		out = append(out, Part{K: .035, M: k.Top, Rough: .002, Freq: 34, S: []Shape{
			Cone(s, e, .060, .053),
			Cone(e, e.Lerp(w, .88), .053, .046),
		}}, Part{M: k.Top, S: []Shape{Cone(e.Lerp(w, .87), e.Lerp(w, .95), .037, .035)}}, hand(h, w, k.Skin, left))
		top.S = append(top.S, Cone(s, s.Lerp(e, .35), .055, .052))
	}
	arm(L, q.L, true)
	arm(R, q.R, false)
	hood := chest.At(0, .165, -.040).Turn(0, 58, 0)
	top.S = append(top.S, Ring(hood, .078, .031), Egg(chest.At(0, .120, -.105).Turn(0, 14, 0), .105, .088, .042))
	out = append(out, top)

	leg := func(s float64, f Foot) {
		a := hips.P(s*.088, -.035, 0)
		an := reach(a, f.At, .868)
		kn := bend(a, an, .435, .435, f.Pole)
		out = append(out, Part{K: .045, M: k.Legs, Rough: .0022, Freq: 30, S: []Shape{
			Cone(a, kn, .088, .066),
			Cone(kn, an.Add(kn.Sub(an).Unit().Mul(.005)), .064, .056),
			Egg(hips.At(0, -.02, 0), .146, .095, .112),
		}})
		t := Aim(an, f.Dir, V{0, 1, 0})
		out = append(out, Part{K: .03, M: k.Shoes, Cut: true, CutP: t.P(0, -.082, 0), CutN: t.Y.Mul(-1), CutK: .006, S: []Shape{
			Cone(t.P(0, -.044, -.045), t.P(0, -.054, .105), .044, .043),
			Cone(t.P(0, -.054, .105), t.P(0, -.062, .165), .043, .032),
			Cone(t.P(0, -.005, -.012), t.P(0, -.035, .05), .046, .040),
		}})
	}
	leg(1, q.FL)
	leg(-1, q.FR)
	return out
}

// Standing gives a relaxed pose to start from.
func Standing(x, z, yaw float64) Pose {
	f := World(V{x, 0, z}).Turn(yaw, 0, 0)
	return Pose{
		Hips: f.P(0, .978, 0), HipYaw: yaw,
		L:  Hand{At: f.P(.255, .85, .04), Dir: f.D(.05, -1, .12), Palm: f.D(-1, 0, 0), Curl: .3, Pole: f.D(.5, 0, -1)},
		R:  Hand{At: f.P(-.255, .85, .04), Dir: f.D(-.05, -1, .12), Palm: f.D(1, 0, 0), Curl: .3, Pole: f.D(-.5, 0, -1)},
		FL: Foot{At: f.P(.115, .082, .02), Dir: f.D(.22, 0, 1), Pole: f.D(.1, 0, 1)},
		FR: Foot{At: f.P(-.115, .082, -.01), Dir: f.D(-.22, 0, 1), Pole: f.D(-.1, 0, 1)},
	}
}
