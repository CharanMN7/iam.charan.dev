package main

import "math"

var pow = math.Pow

func hex(h uint32) V {
	c := func(v uint32) float64 {
		x := float64(v&255) / 255
		if x <= .04045 {
			return x / 12.92
		}
		return pow((x+.055)/1.055, 2.4)
	}
	return V{c(h >> 16), c(h >> 8), c(h)}
}

func dark(tint uint32, k float64) Look {
	t := hex(tint)
	m := func(a, g float64) Mat { return Mat{C: t.Mul(a * k), Gloss: g} }
	return Look{Skin: m(.5, .25), Hair: m(.12, .3), Top: m(.32, .05), Legs: m(.2, .05), Shoes: m(.3, .3)}
}

// The person in the middle, on a stool, hands together, in no hurry.
func sitter(back bool) Scene {
	yaw := 34.0
	name := "sitter"
	if back {
		yaw, name = 180-14, "sitter-back"
	}
	f := World(V{0, 0, 0}).Turn(yaw, 0, 0)
	p := Pose{
		Hips: f.P(0, .585, -.03), HipYaw: yaw, HipPitch: 4,
		Pitch: 9, HPitch: -5, HYaw: 8,
		L:  Hand{At: f.P(.075, .66, .36), Dir: f.D(-.75, -.45, .5), Palm: f.D(-.4, -.8, -.3), Curl: .55, Pole: f.D(.9, -.5, -.3)},
		R:  Hand{At: f.P(-.075, .665, .365), Dir: f.D(.75, -.45, .5), Palm: f.D(.4, -.8, -.3), Curl: .55, Pole: f.D(-.9, -.5, -.3)},
		FL: Foot{At: f.P(.165, .082, .40), Dir: f.D(.25, 0, 1), Pole: f.D(.35, .8, 1)},
		FR: Foot{At: f.P(-.15, .082, .30), Dir: f.D(-.28, 0, 1), Pole: f.D(-.35, .8, 1)},
	}
	parts := Body(p, dark(0x4f6f69, .55))
	wood := Mat{C: hex(0x3a4a44).Mul(.5), Gloss: .3}
	seat := World(V{0, 0, 0}).Turn(yaw, 0, 0).At(0, .455, -.02)
	parts = append(parts, Part{M: wood, S: []Shape{Tube(seat, .175, .017, .012)}})
	for _, a := range [][2]float64{{1, 1}, {-1, 1}, {1, -1}, {-1, -1}} {
		parts = append(parts, Part{M: wood, S: []Shape{Cone(seat.P(a[0]*.105, -.01, a[1]*.105), seat.P(a[0]*.165, -.45, a[1]*.165), .014, .011)}})
	}
	return Scene{Name: name, W: 1100, H: 1400, Eye: V{0, 1.02, 6.2}, Aim: V{0, .665, 0}, Fov: 14.2, Parts: parts, Alpha: true, Floor: true, Haze: 0,
		Sky: func(x, y float64) V { return V{} }, Amb: hex(0xbcd0c8).Mul(.2), Rim: hex(0xeaf6f0).Mul(.34),
		Lights: []Light{{V{-.55, .75, -.75}.Unit(), hex(0xf6fff9).Mul(3.4), .12}, {V{.8, .35, -.6}.Unit(), hex(0xdff2ea).Mul(2.2), .12}, {V{.3, .9, .7}.Unit(), hex(0xcfe0d8).Mul(.22), .3}}}
}
