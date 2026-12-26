// Draws the stand-in figures: go run . [-scale 1] [-spp 9] [-only name] <out dir>
package main

import (
	"flag"
	"fmt"
	"path/filepath"
	"strings"
	"time"
)

func main() {
	scale := flag.Float64("scale", 1, "size, 1 is full")
	spp := flag.Int("spp", 9, "samples per pixel")
	only := flag.String("only", "", "names, comma separated")
	flag.Parse()
	out := flag.Arg(0)
	if out == "" {
		out = "."
	}
	for _, s := range scenes() {
		if *only != "" && !strings.Contains(","+*only+",", ","+s.Name+",") {
			continue
		}
		t := time.Now()
		s.Render(filepath.Join(out, s.Name+".png"), *scale, *spp)
		fmt.Println(s.Name, time.Since(t).Round(time.Millisecond))
	}
}
