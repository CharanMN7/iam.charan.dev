package main

import (
	"image"
	"image/color"
	"image/png"
	"math"
	"math/rand"
	"os"
	"runtime"
	"sync"
	"sync/atomic"
)

type Light struct {
	Dir  V // towards the light
	C    V
	Soft float64
}

// Scene: parts against a lit backdrop. Sky gives the light in a direction
// seen from the camera; Haze is how fast things sink into it.
type Scene struct {
	Name     string
	W, H     int
	Eye, Aim V
	Fov      float64 // vertical, degrees
	Parts    []Part
	Lights   []Light
	Sky      func(x, y float64) V // screen: x -1..1 (scaled by aspect), y -1..1
	Amb      V
	Floor    bool
	FloorC   V
	Shine    float64 // floor reflection
	Haze     float64
	Alpha    bool // cut the figure out instead of painting the sky
	Grain    float64
	Rim      V // the glow of the backdrop, wrapping round edges
}

func (s *Scene) dist(p V) (float64, int) {
	best, id := 1e9, -1
	for i := range s.Parts {
		if d := s.Parts[i].Dist(p, best); d < best {
			best, id = d, i
		}
	}
	return best, id
}

func (s *Scene) march(o, d V, far float64) (float64, int) {
	t := .02
	for i := 0; i < 200 && t < far; i++ {
		h, id := s.dist(o.Add(d.Mul(t)))
		if h < .0004*(1+t*.25) {
			return t, id
		}
		t += h * .92
	}
	return -1, -1
}

func (s *Scene) shade(p, n, l V, k float64) float64 {
	res, t := 1.0, .012
	for i := 0; i < 28 && t < 3; i++ {
		h, _ := s.dist(p.Add(l.Mul(t)))
		res = math.Min(res, k*h/t)
		if res < .004 {
			return 0
		}
		t += clamp(h, .012, .25)
	}
	return clamp(res, 0, 1)
}

func (s *Scene) normal(p V) V {
	e := .0011
	a, b, c, d := V{e, -e, -e}, V{-e, -e, e}, V{-e, e, -e}, V{e, e, e}
	f := func(v V) V { h, _ := s.dist(p.Add(v)); return v.Mul(h) }
	return f(a).Add(f(b)).Add(f(c)).Add(f(d)).Unit()
}

func (s *Scene) color(o, d V, sx, sy float64, depth int) (V, float64) {
	sky := s.Sky(sx, sy)
	t, id := s.march(o, d, 40)
	tf := -1.0
	if s.Floor && d.Y < -1e-4 {
		tf = -o.Y / d.Y
	}
	if tf > 0 && (t < 0 || tf < t) {
		p := o.Add(d.Mul(tf))
		ao := 1.0
		for i, a := 1, 1.0; i <= 5; i++ {
			h := .05 * float64(i)
			e, _ := s.dist(p.Add(V{0, h, 0}))
			ao -= a * math.Max(0, h-e) * 1.6
			a *= .75
		}
		sh := 0.0
		for _, l := range s.Lights {
			if l.Dir.Y > 0 {
				sh += (1 - s.shade(p, V{0, 1, 0}, l.Dir, 2.2)) * l.C.Len() * .6
			}
		}
		dark := clamp(ao, 0, 1) / (1 + sh*.55)
		if s.Alpha {
			a := (1 - dark) * smooth(1, .15, math.Hypot(p.X/.56, (p.Z-.05)/.75))
			return V{.05, .09, .08}, clamp(a, 0, 1) * .75
		}
		c := s.FloorC.Mul(dark)
		if s.Shine > 0 && depth == 0 {
			r := V{d.X, -d.Y, d.Z}
			if tr, ir := s.march(p, r, 6); tr > 0 {
				rc, _ := s.surface(p.Add(r.Mul(tr)), r, ir)
				c = c.Lerp(rc, s.Shine*math.Exp(-tr*1.6))
			}
		}
		f := 1 - math.Exp(-s.Haze*tf*tf*.05)
		return c.Lerp(sky, f), 1
	}
	if t < 0 {
		if s.Alpha {
			return V{}, 0
		}
		return sky, 1
	}
	c, _ := s.surface(o.Add(d.Mul(t)), d, id)
	f := 1 - math.Exp(-s.Haze*t*t*.02)
	if s.Alpha {
		return c, 1
	}
	return c.Lerp(sky, f), 1
}

func (s *Scene) surface(p, d V, id int) (V, float64) {
	m := s.Parts[id].M
	n := s.normal(p)
	ao := 1.0
	for i, a := 1, 1.0; i <= 4; i++ {
		h := .022 * float64(i)
		e, _ := s.dist(p.Add(n.Mul(h)))
		ao -= a * math.Max(0, h-e) * 7
		a *= .7
	}
	ao = clamp(ao, .1, 1)
	v := d.Mul(-1)
	c := m.Glow.Add(m.C.Had(s.Amb).Mul(ao * (.6 + .4*n.Y)))
	if s.Parts[id].M.Glow.Len() == 0 {
		e := 1 - clamp(n.Dot(v), 0, 1)
		c = c.Add(s.Rim.Mul(math.Pow(e, 3.2) * ao * (.72 + .28*n.Y)))
	}
	for _, l := range s.Lights {
		nl := n.Dot(l.Dir)
		if nl <= 0 {
			continue
		}
		sh := s.shade(p.Add(n.Mul(.004)), n, l.Dir, 1/l.Soft)
		if sh <= 0 {
			continue
		}
		h := l.Dir.Add(v).Unit()
		fr := .04 + .96*math.Pow(1-clamp(h.Dot(v), 0, 1), 5)
		sp := math.Pow(clamp(n.Dot(h), 0, 1), 6+m.Gloss*60) * (.5 + m.Gloss*3) * fr
		c = c.Add(l.C.Had(m.C.Add(V{1, 1, 1}.Mul(sp))).Mul(nl * sh))
	}
	return c, 1
}

func (s *Scene) Render(path string, scale float64, spp int) {
	W, H := int(float64(s.W)*scale), int(float64(s.H)*scale)
	for i := range s.Parts {
		s.Parts[i].seal()
	}
	img := image.NewNRGBA(image.Rect(0, 0, W, H))
	f := Aim(s.Eye, s.Aim.Sub(s.Eye), V{0, 1, 0})
	f.X = f.X.Mul(-1) // screen right
	tan := math.Tan(s.Fov * math.Pi / 360)
	asp := float64(W) / float64(H)
	type px struct {
		c V
		a float64
	}
	buf := make([]px, W*H)
	each := func(f func(y int, rng *rand.Rand)) {
		var row int64 = -1
		var wg sync.WaitGroup
		for w := 0; w < max(1, runtime.NumCPU()-2); w++ {
			wg.Add(1)
			go func() {
				defer wg.Done()
				for {
					y := int(atomic.AddInt64(&row, 1))
					if y >= H {
						return
					}
					f(y, rand.New(rand.NewSource(int64(y))))
				}
			}()
		}
		wg.Wait()
	}
	ray := func(x, y int, jx, jy float64) (V, float64) {
		u := (2*(float64(x)+jx)/float64(W) - 1) * asp
		v := 1 - 2*(float64(y)+jy)/float64(H)
		return s.color(s.Eye, f.D(u*tan, v*tan, 1).Unit(), u, v, 0)
	}
	each(func(y int, _ *rand.Rand) {
		for x := 0; x < W; x++ {
			c, a := ray(x, y, .5, .5)
			buf[y*W+x] = px{c, a}
		}
	})
	// Only pixels that differ from a neighbour get the full set of samples.
	edge := func(x, y int) bool {
		p := buf[y*W+x]
		for _, d := range [][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}, {1, 1}, {-1, -1}, {1, -1}, {-1, 1}} {
			i, j := x+d[0], y+d[1]
			if i < 0 || j < 0 || i >= W || j >= H {
				continue
			}
			q := buf[j*W+i]
			if math.Abs(p.a-q.a) > .04 || p.c.Sub(q.c).Len() > .012+.10*math.Max(p.c.Len(), q.c.Len()) {
				return true
			}
		}
		return false
	}
	n := int(math.Ceil(math.Sqrt(float64(spp))))
	to := func(l, g float64) uint8 {
		l = math.Max(l, 0)
		l = l * (1 + l*.12) / (1 + l*.42) * 1.2679 // a soft shoulder, white stays white
		return uint8(clamp((1.055*math.Pow(l, 1/2.4)-.055+g)*255+.5, 0, 255))
	}
	each(func(y int, rng *rand.Rand) {
		for x := 0; x < W; x++ {
			p := buf[y*W+x]
			if edge(x, y) {
				var c V
				a := 0.0
				for i := 0; i < n*n; i++ {
					q, b := ray(x, y, (float64(i%n)+rng.Float64())/float64(n), (float64(i/n)+rng.Float64())/float64(n))
					c = c.Add(q.Mul(b))
					a += b
				}
				if a > 0 {
					c = c.Mul(1 / a)
				}
				p = px{c, a / float64(n*n)}
			}
			g := (rng.Float64() + rng.Float64() - 1) * s.Grain
			img.SetNRGBA(x, y, color.NRGBA{to(p.c.X, g), to(p.c.Y, g), to(p.c.Z, g), uint8(clamp(p.a*255+.5, 0, 255))})
		}
	})
	o, err := os.Create(path)
	if err != nil {
		panic(err)
	}
	defer o.Close()
	if err := png.Encode(o, img); err != nil {
		panic(err)
	}
}
