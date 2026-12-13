package main

import (
	"io"
	"net/http"
	"strings"
	"testing"
)

func TestServe(t *testing.T) {
	url, running, err := serve()
	if err != nil || running {
		t.Fatal(err, running)
	}
	r, err := http.Get(url)
	if err != nil {
		t.Fatal(err)
	}
	b, _ := io.ReadAll(r.Body)
	if r.Header.Get("X-Civilio") != "1" || !strings.Contains(string(b), "GAME_VERSION") || len(b) < 1e6 {
		t.Fatal("bad page", len(b))
	}
	// 두 번째 실행은 '이미 실행 중'으로 알아차림
	if _, running2, _ := serve(); !running2 {
		t.Fatal("second instance not detected")
	}
	t.Log(url, len(b))
}
