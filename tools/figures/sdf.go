package main

import "math"

// Vectors and frames.

type V struct{ X, Y, Z float64 }

func (a V) Add(b V) V             { return V{a.X + b.X, a.Y + b.Y, a.Z + b.Z} }
func (a V) Sub(b V) V             { return V{a.X - b.X, a.Y - b.Y, a.Z - b.Z} }
func (a V) Mul(s float64) V       { return V{a.X * s, a.Y * s, a.Z * s} }
func (a V) Dot(b V) float64       { return a.X*b.X + a.Y*b.Y + a.Z*b.Z }
func (a V) Len() float64          { return math.Sqrt(a.Dot(a)) }
func (a V) Had(b V) V             { return V{a.X * b.X, a.Y * b.Y, a.Z * b.Z} }
func (a V) Cross(b V) V           { return V{a.Y*b.Z - a.Z*b.Y, a.Z*b.X - a.X*b.Z, a.X*b.Y - a.Y*b.X} }
func (a V) Lerp(b V, t float64) V { return a.Mul(1 - t).Add(b.Mul(t)) }
func (a V) Unit() V {
	l := a.Len()
	if l < 1e-12 {
		return V{0, 1, 0}
	}
	return a.Mul(1 / l)
}
func clamp(x, a, b float64) float64 { return math.Max(a, math.Min(b, x)) }
func smooth(a, b, x float64) float64 {
	t := clamp((x-a)/(b-a), 0, 1) // a may be above b: then it falls
	return t * t * (3 - 2*t)
}

// Frame is a place with axes: X to the figure's left, Y up, Z forward.
type Frame struct{ O, X, Y, Z V }

func World(o V) Frame                    { return Frame{o, V{1, 0, 0}, V{0, 1, 0}, V{0, 0, 1}} }
func (f Frame) P(x, y, z float64) V      { return f.O.Add(f.X.Mul(x)).Add(f.Y.Mul(y)).Add(f.Z.Mul(z)) }
func (f Frame) D(x, y, z float64) V      { return f.X.Mul(x).Add(f.Y.Mul(y)).Add(f.Z.Mul(z)) }
func (f Frame) At(x, y, z float64) Frame { f.O = f.P(x, y, z); return f }
func (f Frame) L(p V) V                  { d := p.Sub(f.O); return V{d.Dot(f.X), d.Dot(f.Y), d.Dot(f.Z)} }

// Turn by yaw (left), pitch (forward), roll, in degrees, in the frame's own axes.
func (f Frame) Turn(yaw, pitch, roll float64) Frame {
	r := func(a, b V, deg float64) (V, V) {
		s, c := math.Sincos(deg * math.Pi / 180)
		return a.Mul(c).Add(b.Mul(s)), b.Mul(c).Sub(a.Mul(s))
	}
	f.Z, f.X = r(f.Z, f.X, yaw)
	f.Y, f.Z = r(f.Y, f.Z, pitch)
	f.X, f.Y = r(f.X, f.Y, roll)
	return f
}

// Aim: a frame whose Z points along dir with Y as close to up as it gets.
func Aim(o, dir, up V) Frame {
	z := dir.Unit()
	x := up.Cross(z)
	if x.Len() < 1e-6 {
		x = V{1, 0, 0}
	}
	x = x.Unit()
	return Frame{o, x, z.Cross(x), z}
}

// Shapes.

type Shape struct {
	Kind int // 0 cone, 1 ellipsoid, 2 box, 3 torus, 4 cylinder
	A, B V
	R, S float64
	F    Frame
	H    V
}

func Cone(a, b V, ra, rb float64) Shape  { return Shape{Kind: 0, A: a, B: b, R: ra, S: rb} }
func Ball(c V, r float64) Shape          { return Shape{Kind: 0, A: c, B: c.Add(V{0, 1e-5, 0}), R: r, S: r} }
func Egg(f Frame, x, y, z float64) Shape { return Shape{Kind: 1, F: f, H: V{x, y, z}} }
func Box(f Frame, x, y, z, round float64) Shape {
	return Shape{Kind: 2, F: f, H: V{x - round, y - round, z - round}, R: round}
}
func Ring(f Frame, R, r float64) Shape { return Shape{Kind: 3, F: f, R: R, S: r} } // around Z
func Tube(f Frame, r, half, round float64) Shape {
	return Shape{Kind: 4, F: f, R: r - round, S: half - round, H: V{round, 0, 0}}
} // along Y

func (s *Shape) Dist(p V) float64 {
	switch s.Kind {
	case 0:
		pa, ba := p.Sub(s.A), s.B.Sub(s.A)
		h := clamp(pa.Dot(ba)/ba.Dot(ba), 0, 1)
		return pa.Sub(ba.Mul(h)).Len() - (s.R + (s.S-s.R)*h)
	case 1:
		q := s.F.L(p)
		a := V{q.X / s.H.X, q.Y / s.H.Y, q.Z / s.H.Z}
		b := V{a.X / s.H.X, a.Y / s.H.Y, a.Z / s.H.Z}
		k0, k1 := a.Len(), b.Len()
		if k1 < 1e-9 {
			return -math.Min(s.H.X, math.Min(s.H.Y, s.H.Z))
		}
		return k0 * (k0 - 1) / k1
	case 2:
		q := s.F.L(p)
		x, y, z := math.Abs(q.X)-s.H.X, math.Abs(q.Y)-s.H.Y, math.Abs(q.Z)-s.H.Z
		o := V{math.Max(x, 0), math.Max(y, 0), math.Max(z, 0)}.Len()
		return o + math.Min(math.Max(x, math.Max(y, z)), 0) - s.R
	case 3:
		q := s.F.L(p)
		a := math.Hypot(q.X, q.Y) - s.R
		return math.Hypot(a, q.Z) - s.S
	default:
		q := s.F.L(p)
		a, b := math.Hypot(q.X, q.Z)-s.R, math.Abs(q.Y)-s.S
		return math.Hypot(math.Max(a, 0), math.Max(b, 0)) + math.Min(math.Max(a, b), 0) - s.H.X
	}
}

func (s *Shape) bound() (V, float64) {
	switch s.Kind {
	case 0:
		return s.A.Lerp(s.B, .5), s.B.Sub(s.A).Len()/2 + math.Max(s.R, s.S)
	case 1:
		return s.F.O, math.Max(s.H.X, math.Max(s.H.Y, s.H.Z))
	case 2:
		return s.F.O, s.H.Len() + s.R
	case 3:
		return s.F.O, s.R + s.S
	default:
		return s.F.O, math.Hypot(s.R, s.S) + s.H.X
	}
}

// Mat is what a part is made of. Glow is light it gives off.
type Mat struct {
	C, Glow V
	Gloss   float64
}

// Part is a set of shapes melted together (K), optionally cut by a plane.
type Part struct {
	S     []Shape
	K     float64
	M     Mat
	Cut   bool
	CutP  V
	CutN  V // the side it points to is removed
	CutK  float64
	Rough float64 // surface noise, metres
	Freq  float64
	c     V
	r     float64
}

func (g *Part) seal() {
	var lo, hi V
	for i := range g.S {
		c, r := g.S[i].bound()
		a, b := c.Sub(V{r, r, r}), c.Add(V{r, r, r})
		if i == 0 {
			lo, hi = a, b
		} else {
			lo = V{math.Min(lo.X, a.X), math.Min(lo.Y, a.Y), math.Min(lo.Z, a.Z)}
			hi = V{math.Max(hi.X, b.X), math.Max(hi.Y, b.Y), math.Max(hi.Z, b.Z)}
		}
	}
	g.c = lo.Lerp(hi, .5)
	for i := range g.S {
		c, r := g.S[i].bound()
		g.r = math.Max(g.r, c.Sub(g.c).Len()+r)
	}
	g.r += g.K + g.Rough
}

func (g *Part) Dist(p V, best float64) float64 {
	if b := p.Sub(g.c).Len() - g.r; b > best {
		return b
	} else if b > .4 {
		return b
	}
	d := g.S[0].Dist(p)
	for i := 1; i < len(g.S); i++ {
		e := g.S[i].Dist(p)
		if g.K <= 0 {
			d = math.Min(d, e)
			continue
		}
		h := math.Max(g.K-math.Abs(d-e), 0) / g.K
		d = math.Min(d, e) - h*h*g.K*.25
	}
	if g.Cut {
		e := p.Sub(g.CutP).Dot(g.CutN)
		if g.CutK > 0 {
			h := math.Max(g.CutK-math.Abs(d-e), 0) / g.CutK
			d = math.Max(d, e) + h*h*g.CutK*.25
		} else {
			d = math.Max(d, e)
		}
	}
	if g.Rough > 0 {
		q := p.Mul(g.Freq)
		d += g.Rough * math.Sin(q.X+1.3*math.Sin(q.Y*.7)) * math.Sin(q.Y*1.1+math.Sin(q.Z)) * math.Sin(q.Z*.9+1.7)
		d *= .8
	}
	return d
}
