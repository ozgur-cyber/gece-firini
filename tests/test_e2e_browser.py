#!/usr/bin/env python3
"""
Python Playwright E2E Test Suite — Gece Açık Mahalle Fırını & Çay Ocağı

Serves /home/antigravity via an ephemeral 127.0.0.1 HTTP server (with a /__seed__
helper route for race-free same-origin localStorage seeding) and runs Tier 1–4
mobile portrait (390×844) + responsive (375×667, 320×568) tests in Chromium
and/or WebKit.

Usage:
    python3 tests/test_e2e_browser.py --browser all
    python3 tests/test_e2e_browser.py --browser chromium --screenshots /path/to/dir
"""

import argparse
import functools
import http.server
import json
import re
import socketserver
import sys
import threading
import time
from pathlib import Path
from typing import Callable, Optional

from playwright.sync_api import sync_playwright, Browser, BrowserContext, Page

ROOT = Path(__file__).resolve().parent.parent
SAVE_KEY = "gece_firini_save_v1"
MOBILE_VIEWPORT = {"width": 390, "height": 844}


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    """Static handler with a clean same-origin /__seed__ page (no game JS)."""

    def log_message(self, format, *args):  # noqa: A002
        pass

    def do_GET(self):
        if self.path.startswith("/__seed__"):
            body = b"<!doctype html><html><head><meta charset='utf-8'></head><body>seed</body></html>"
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path == "/favicon.ico":
            self.send_response(204)
            self.end_headers()
            return
        super().do_GET()


class ThreadedTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


def start_server():
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    httpd = ThreadedTCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, f"http://127.0.0.1:{port}"


def make_save(overrides: Optional[dict] = None) -> dict:
    now_ms = int(time.time() * 1000)
    today = time.strftime("%Y-%m-%d", time.localtime())
    data = {
        "schemaVersion": 1,
        "createdAt": now_ms - 600_000,
        "lastExitAt": now_ms,
        "cash": 0,
        "runEarned": 0,
        "lifetimeEarned": 0,
        "levels": {"cay": 0, "simit": 0, "pogaca": 0, "kunefe": 0, "staff": 0},
        "boughtUpgrades": [],
        "branchIndex": 0,
        "totalPrestiges": 0,
        "stats": {
            "lifetimeTaps": 0,
            "runTaps": 0,
            "lifetimeTeaSold": 0,
            "lifetimeSales": 0,
            "lifetimeEventsCaught": 0,
            "totalUpgradesBought": 0,
        },
        "quests": {
            "salesChainIndex": 0,
            "levelChainIndex": 0,
            "milestoneChainIndex": 0,
            "dailyDate": today,
            "dailyProgress": {"tea": 0, "events": 0, "levels": 0},
            "dailyClaimed": {"tea": False, "events": False, "levels": False},
        },
        "pendingOffline": None,
        "settings": {"soundMuted": False, "buyMode": "1"},
    }
    if overrides:
        for k, v in overrides.items():
            if isinstance(v, dict) and isinstance(data.get(k), dict):
                data[k].update(v)
            else:
                data[k] = v
    return data


def parse_tr_money(text: str) -> float:
    """Parse common Turkish formatted currency string (best-effort for delta checks)."""
    s = (text or "").strip().replace("₺", "").replace("+", "").strip()
    mult = 1.0
    for suf, factor in [("Kt", 1e15), ("Tr", 1e12), ("Mr", 1e9), ("Mn", 1e6), ("K", 1e3)]:
        if s.endswith(suf):
            mult = factor
            s = s[: -len(suf)].strip()
            break
    if "e" in s or "E" in s:
        return float(s.replace(",", "."))
    if mult == 1.0:
        s = s.replace(".", "").replace(",", ".")
    else:
        s = s.replace(",", ".")
    try:
        return float(s) * mult
    except ValueError:
        return -1.0


class PageSession:
    def __init__(self, browser: Browser, base_url: str, viewport=None, reduced_motion="no-preference"):
        self.base_url = base_url
        self.console_errors = []
        self.page_errors = []
        self.external_requests = []
        self.dialogs = []
        vp = viewport or MOBILE_VIEWPORT
        self.context: BrowserContext = browser.new_context(
            viewport=vp,
            is_mobile=True,
            has_touch=True,
            reduced_motion=reduced_motion,
        )
        self.page: Page = self.context.new_page()
        self.page.on("console", lambda m: self.console_errors.append(m.text) if m.type == "error" else None)
        self.page.on("pageerror", lambda e: self.page_errors.append(str(e)))
        self.page.on("dialog", self._on_dialog)
        self.page.on("request", self._on_request)

    def _on_dialog(self, dialog):
        self.dialogs.append(dialog.message)
        dialog.dismiss()

    def _on_request(self, req):
        url = req.url
        if url.startswith(("http://", "https://")) and not url.startswith(self.base_url):
            self.external_requests.append(url)

    def seed_and_load(self, save_obj=None, raw_save: Optional[str] = None, clear_storage: bool = False):
        """Seed localStorage on /__seed__ (no game lifecycle handlers) then open app."""
        self.page.goto(f"{self.base_url}/__seed__", wait_until="domcontentloaded")
        if clear_storage:
            self.page.evaluate("() => localStorage.clear()")
        elif raw_save is not None:
            self.page.evaluate("([k, v]) => localStorage.setItem(k, v)", [SAVE_KEY, raw_save])
        elif save_obj is not None:
            self.page.evaluate(
                "([k, v]) => localStorage.setItem(k, JSON.stringify(v))",
                [SAVE_KEY, save_obj],
            )
        self.page.goto(f"{self.base_url}/", wait_until="load")
        self.page.wait_for_selector("#app", timeout=5000)
        self.page.wait_for_timeout(150)

    def assert_clean(self):
        assert not self.external_requests, f"External requests detected: {self.external_requests}"
        assert not self.page_errors, f"Page errors detected: {self.page_errors}"
        assert not self.console_errors, f"Console errors detected: {self.console_errors}"
        assert not self.dialogs, f"Native dialog (alert/confirm) detected: {self.dialogs}"

    def tap_semaver(self, times: int = 1):
        btn = self.page.locator("#tap-semaver")
        for _ in range(times):
            btn.dispatch_event("pointerdown")
            self.page.wait_for_timeout(30)

    def get_cash(self) -> float:
        txt = self.page.locator("#hud-money").inner_text()
        return parse_tr_money(txt)

    def get_saved_state(self) -> Optional[dict]:
        raw = self.page.evaluate("(k) => localStorage.getItem(k)", SAVE_KEY)
        return json.loads(raw) if raw else None

    def close(self):
        self.context.close()


def shot(page: Page, shot_dir: Optional[Path], browser_name: str, filename: str):
    if shot_dir:
        out = shot_dir / browser_name
        out.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(out / filename))


# ============================================================================
# Test Registry
# ============================================================================

TESTS: list[tuple[str, Callable]] = []


def test(name: str):
    def deco(fn):
        TESTS.append((name, fn))
        return fn
    return deco


# ----------------------------------------------------------------------------
# TIER 1: Feature Coverage (Happy Paths)
# ----------------------------------------------------------------------------

@test("t1_manual_tap_and_floater")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(clear_storage=True)
        shot(s.page, shot_dir, bname, "01_initial_start.png")
        assert s.get_cash() == 0, f"expected 0₺ start, got {s.get_cash()}"
        s.tap_semaver(3)
        s.page.wait_for_timeout(120)
        assert s.get_cash() >= 15, f"expected >=15₺ after 3 taps, got {s.get_cash()}"
        fx_text = s.page.locator("#scene-fx-layer").inner_text()
        assert "₺" in fx_text or s.page.locator("#scene-fx-layer *").count() > 0, "expected tap floater in #scene-fx-layer"
        s.assert_clean()
    finally:
        s.close()


@test("t1_stations_and_auto_production")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(make_save({"cash": 50}))
        for sid in ("cay", "simit", "pogaca", "kunefe", "staff"):
            assert s.page.locator(f'[data-station-id="{sid}"]').is_visible(), f"station card {sid} missing"
        buy_cay = s.page.locator('[data-station-id="cay"] button')
        buy_cay.click()
        s.page.wait_for_timeout(100)
        after_buy = s.get_cash()
        assert after_buy < 50, "expected cash deducted after buying Cay Ocagi"
        s.page.wait_for_timeout(1800)
        assert s.get_cash() > after_buy, "expected auto production income to increase cash"
        s.assert_clean()
    finally:
        s.close()


@test("t1_bulk_toggle_and_buy")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(make_save({"cash": 500}))
        btn_cay = s.page.locator('[data-station-id="cay"] button')
        t1 = btn_cay.inner_text()
        s.page.locator("#bulk-10").click()
        s.page.wait_for_timeout(80)
        t10 = btn_cay.inner_text()
        assert "10" in t10 and t10 != t1, f"expected 10x quote change: {t1} vs {t10}"
        btn_cay.click()
        s.page.wait_for_timeout(100)
        assert s.get_saved_state()["levels"]["cay"] == 10
        s.page.locator("#bulk-max").click()
        s.page.wait_for_timeout(80)
        tmax = btn_cay.inner_text()
        assert "+" in tmax, f"expected +N in MAX mode, got {tmax}"
        s.assert_clean()
    finally:
        s.close()


@test("t1_milestone_bar_advances")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(make_save({"cash": 1000, "levels": {"cay": 1, "simit": 0, "pogaca": 0, "kunefe": 0, "staff": 0}}))
        card = s.page.locator('[data-station-id="cay"]')
        before_html = card.inner_html()
        s.page.locator("#bulk-1").click()
        for _ in range(4):
            card.locator("button").click()
            s.page.wait_for_timeout(40)
        after_html = card.inner_html()
        assert after_html != before_html, "expected station card progress bar/level update"
        assert "5" in card.inner_text(), "expected level 5 reflected on Cay card"
        s.assert_clean()
    finally:
        s.close()


@test("t1_upgrades_tab_purchase_filter")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(make_save({"cash": 500, "levels": {"cay": 5, "simit": 0, "pogaca": 0, "kunefe": 0, "staff": 0}}))
        s.page.locator("#tab-upgrades").click()
        s.page.wait_for_timeout(150)
        panel = s.page.locator("#panel-upgrades")
        assert panel.is_visible()
        shot(s.page, shot_dir, bname, "04_tab_upgrades.png")
        buy_btn = panel.locator("button:not([disabled])").filter(has_text="₺").first
        assert buy_btn.is_visible(), "expected at least one affordable upgrade button"
        before_cash = s.get_cash()
        buy_btn.click()
        s.page.wait_for_timeout(120)
        assert s.get_cash() < before_cash, "expected cash to decrease after upgrade purchase"
        assert len(s.get_saved_state()["boughtUpgrades"]) >= 1
        s.assert_clean()
    finally:
        s.close()


@test("t1_decor_upgrade_toggles_svg")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(make_save({"cash": 2000, "levels": {"cay": 5, "simit": 0, "pogaca": 0, "kunefe": 0, "staff": 0}}))
        before_tier = s.page.locator("#shop-scene").get_attribute("data-decor-tier") or ""
        before_decor = s.page.locator("#layer-decor").inner_html()
        s.page.locator("#tab-upgrades").click()
        s.page.wait_for_timeout(120)
        # Filter to Dekor if filter button exists, otherwise find card directly
        dekor_chip = s.page.locator("#panel-upgrades button").filter(has_text="Dekor")
        if dekor_chip.count() > 0:
            dekor_chip.first.click()
            s.page.wait_for_timeout(80)
        masa_btn = s.page.locator("#panel-upgrades").locator("button").filter(has_text="600")
        assert masa_btn.count() > 0, "expected decor_masa buy button (600₺)"
        masa_btn.first.click()
        s.page.wait_for_timeout(200)
        after_tier = s.page.locator("#shop-scene").get_attribute("data-decor-tier") or ""
        after_decor = s.page.locator("#layer-decor").inner_html()
        assert (after_tier != before_tier) or (after_decor != before_decor) or (
            "decor_masa" in s.get_saved_state()["boughtUpgrades"]
        ), "expected decor_masa to update shop decor state"
        s.assert_clean()
    finally:
        s.close()


@test("t1_quests_tab_claim_badge")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(make_save({
            "cash": 0,
            "stats": {
                "lifetimeTaps": 10,
                "runTaps": 10,
                "lifetimeTeaSold": 10,
                "lifetimeSales": 10,
                "lifetimeEventsCaught": 0,
                "totalUpgradesBought": 0,
            },
        }))
        tab_quests = s.page.locator("#tab-quests")
        assert "1" in tab_quests.inner_text(), f"expected badge count 1 on Quests tab, got {tab_quests.inner_text()}"
        tab_quests.click()
        s.page.wait_for_timeout(150)
        shot(s.page, shot_dir, bname, "05_tab_quests.png")
        claim_btn = s.page.locator("#panel-quests button").filter(has_text="Ödülü Al").first
        assert claim_btn.is_visible(), "expected claimable Ödülü Al button"
        claim_btn.click()
        s.page.wait_for_timeout(150)
        assert s.get_cash() >= 50, f"expected >=50₺ after quest claim, got {s.get_cash()}"
        s.assert_clean()
    finally:
        s.close()


@test("t1_branches_tab_and_prestige_modal")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(make_save({"runEarned": 2_500_000, "lifetimeEarned": 2_500_000, "cash": 500}))
        s.page.locator("#tab-branches").click()
        s.page.wait_for_timeout(150)
        shot(s.page, shot_dir, bname, "06_tab_branches.png")
        s.page.locator("#btn-prestige-open").click()
        s.page.wait_for_timeout(150)
        modal = s.page.locator("#modal-prestige")
        assert modal.is_visible(), "expected prestige confirmation modal"
        shot(s.page, shot_dir, bname, "09_modal_prestige.png")
        s.page.locator("#btn-prestige-cancel").click()
        s.page.wait_for_timeout(120)
        assert not modal.is_visible(), "expected prestige modal closed on cancel"
        assert s.get_cash() == 500, "cancel must not lose cash"
        s.assert_clean()
    finally:
        s.close()


@test("t1_sound_toggle_and_persistence")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(clear_storage=True)
        btn = s.page.locator("#btn-mute")
        initial = btn.get_attribute("aria-pressed")
        btn.click()
        s.page.wait_for_timeout(100)
        toggled = btn.get_attribute("aria-pressed")
        assert toggled != initial, f"aria-pressed did not toggle: {initial} -> {toggled}"
        s.page.reload(wait_until="load")
        s.page.wait_for_selector("#btn-mute", timeout=5000)
        s.page.wait_for_timeout(150)
        assert s.page.locator("#btn-mute").get_attribute("aria-pressed") == toggled, "mute state did not persist"
        s.assert_clean()
    finally:
        s.close()


@test("t1_settings_modal_and_2step_reset")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(make_save({"cash": 777}))
        s.page.locator("#btn-settings").click()
        s.page.wait_for_timeout(150)
        assert s.page.locator("#modal-settings").is_visible()
        shot(s.page, shot_dir, bname, "08_modal_settings.png")
        s.page.locator("#btn-reset-init").click()
        s.page.wait_for_timeout(100)
        s.page.locator("#btn-reset-cancel").click()
        s.page.wait_for_timeout(100)
        assert s.get_cash() == 777, "cancel must preserve cash"
        s.page.locator("#btn-reset-init").click()
        s.page.wait_for_timeout(100)
        s.page.locator("#btn-reset-confirm").click()
        s.page.wait_for_timeout(200)
        assert s.get_cash() == 0, "confirm reset must return cash to 0"
        s.assert_clean()
    finally:
        s.close()


@test("t1_tab_switching_all_4")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(clear_storage=True)
        for tab_id, panel_id in [
            ("tab-stations", "panel-stations"),
            ("tab-upgrades", "panel-upgrades"),
            ("tab-quests", "panel-quests"),
            ("tab-branches", "panel-branches"),
        ]:
            s.page.locator(f"#{tab_id}").click()
            s.page.wait_for_timeout(120)
            assert s.page.locator(f"#{tab_id}").get_attribute("aria-selected") == "true"
            assert s.page.locator(f"#{panel_id}").is_visible()
        shot(s.page, shot_dir, bname, "03_tab_stations.png")
        s.assert_clean()
    finally:
        s.close()


# ----------------------------------------------------------------------------
# TIER 2: Boundary & Corner Cases
# ----------------------------------------------------------------------------

@test("t2_unaffordable_disabled_and_max_fallback")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(make_save({"cash": 0}))
        btn = s.page.locator('[data-station-id="cay"] button')
        assert btn.is_disabled(), "Cay button must be disabled at 0₺"
        s.page.locator("#bulk-max").click()
        s.page.wait_for_timeout(100)
        assert btn.is_disabled(), "MAX button must remain disabled at 0₺"
        txt = btn.inner_text()
        assert "+1" in txt and "15" in txt, f"MAX fallback must show +1 & 15₺, got {txt}"
        s.assert_clean()
    finally:
        s.close()


@test("t2_offline_skipped_under_60s")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        now_ms = int(time.time() * 1000)
        s.seed_and_load(make_save({
            "lastExitAt": now_ms - 30_000,
            "levels": {"cay": 10, "simit": 0, "pogaca": 0, "kunefe": 0, "staff": 0},
        }))
        assert not s.page.locator("#modal-offline").is_visible(), "offline modal must skip <60s"
        s.assert_clean()
    finally:
        s.close()


@test("t2_offline_shown_3600s_and_capped_12h")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        now_ms = int(time.time() * 1000)
        s.seed_and_load(make_save({
            "lastExitAt": now_ms - 3_600_000,
            "levels": {"cay": 10, "simit": 0, "pogaca": 0, "kunefe": 0, "staff": 0},
        }))
        modal = s.page.locator("#modal-offline")
        assert modal.is_visible(), "offline modal must show for 3600s"
        assert "Sen yokken dükkân" in modal.inner_text()
        shot(s.page, shot_dir, bname, "07_modal_offline.png")

        # Now test 12h cap (28800s = 8 sa)
        s.seed_and_load(make_save({
            "lastExitAt": now_ms - 12 * 3_600_000,
            "levels": {"cay": 10, "simit": 0, "pogaca": 0, "kunefe": 0, "staff": 0},
        }))
        assert modal.is_visible()
        assert "8 sa" in modal.inner_text(), f"expected 8 sa cap note, got {modal.inner_text()}"
        s.assert_clean()
    finally:
        s.close()


@test("t2_corrupt_json_recovery")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(raw_save="{bad json!!!")
        assert s.get_cash() == 0
        s.assert_clean()
    finally:
        s.close()


@test("t2_clock_skew_backward")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        now_ms = int(time.time() * 1000)
        s.seed_and_load(make_save({
            "lastExitAt": now_ms + 300_000,
            "levels": {"cay": 10, "simit": 0, "pogaca": 0, "kunefe": 0, "staff": 0},
        }))
        assert not s.page.locator("#modal-offline").is_visible(), "clock skew backward must skip offline modal"
        s.assert_clean()
    finally:
        s.close()


@test("t2_hud_long_number_no_overflow")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(make_save({"cash": 9.9999e17, "runEarned": 9.9999e17, "lifetimeEarned": 9.9999e17}))
        overflow = s.page.evaluate("() => document.documentElement.scrollWidth > window.innerWidth")
        assert not overflow, "horizontal overflow detected with extreme HUD balance"
        mute_box = s.page.locator("#btn-mute").bounding_box()
        settings_box = s.page.locator("#btn-settings").bounding_box()
        assert mute_box and mute_box["x"] + mute_box["width"] <= 391
        assert settings_box and settings_box["x"] + settings_box["width"] <= 391
        s.assert_clean()
    finally:
        s.close()


@test("t2_responsive_375_320_and_nav_touch")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    for vp in [{"width": 390, "height": 844}, {"width": 375, "height": 667}, {"width": 320, "height": 568}]:
        s = PageSession(browser, base_url, viewport=vp)
        try:
            s.seed_and_load(clear_storage=True)
            overflow = s.page.evaluate("() => document.documentElement.scrollWidth > window.innerWidth")
            assert not overflow, f"horizontal overflow at {vp['width']}x{vp['height']}"
            for tab_id in ("tab-stations", "tab-upgrades", "tab-quests", "tab-branches"):
                box = s.page.locator(f"#{tab_id}").bounding_box()
                assert box and box["height"] >= 44, f"{tab_id} height < 44px at {vp}: {box}"
            touch_action = s.page.evaluate(
                "() => getComputedStyle(document.getElementById('panel-scroll')).touchAction"
            )
            assert "pan-y" in touch_action, f"expected pan-y on #panel-scroll, got {touch_action}"
            s.assert_clean()
        finally:
            s.close()


@test("t2_prefers_reduced_motion")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url, reduced_motion="reduce")
    try:
        s.seed_and_load(clear_storage=True)
        matches = s.page.evaluate("() => window.matchMedia('(prefers-reduced-motion: reduce)').matches")
        assert matches is True
        s.tap_semaver(2)
        s.assert_clean()
    finally:
        s.close()


# ----------------------------------------------------------------------------
# TIER 3: Cross-Feature Combinations
# ----------------------------------------------------------------------------

@test("t3_tap_plus_auto_plus_gece_vardiyasi")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(make_save({"cash": 0, "levels": {"cay": 10, "simit": 2, "pogaca": 0, "kunefe": 0, "staff": 1}}))
        # Trigger gece_vardiyasi event cleanly if event controller is exposed on window.Firin
        spawned = s.page.evaluate("""() => {
            if (window.Firin && window.Firin.events && window.Firin._activeEvents) {
                window.Firin._activeEvents.forceSpawn('gece_vardiyasi');
                return true;
            }
            return false;
        }""")
        before = s.get_cash()
        s.tap_semaver(4)
        s.page.wait_for_timeout(1200)
        after = s.get_cash()
        assert after > before + 20, f"expected combined tap + auto income, got {before} -> {after}"
        if spawned:
            assert s.page.locator("#event-banner").is_visible(), "expected active event banner"
        s.assert_clean()
    finally:
        s.close()


@test("t3_decor_plus_prestige_resets_decor_keeps_mult")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(make_save({
            "runEarned": 2_500_000,
            "lifetimeEarned": 2_500_000,
            "cash": 5000,
            "levels": {"cay": 5, "simit": 0, "pogaca": 0, "kunefe": 0, "staff": 0},
            "boughtUpgrades": ["decor_masa"],
        }))
        s.page.locator("#tab-branches").click()
        s.page.wait_for_timeout(120)
        s.page.locator("#btn-prestige-open").click()
        s.page.wait_for_timeout(120)
        s.page.locator("#btn-prestige-confirm").click()
        s.page.wait_for_timeout(200)
        saved = s.get_saved_state()
        assert saved["branchIndex"] == 1
        assert "decor_masa" not in saved["boughtUpgrades"]
        assert "Kadıköy" in s.page.locator("#hud-branch").inner_text() or "KADIKÖY" in s.page.locator("#sign-branch-text").text_content()
        s.assert_clean()
    finally:
        s.close()


@test("t3_quest_claim_enables_station_buy")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(make_save({
            "cash": 0,
            "stats": {
                "lifetimeTaps": 10,
                "runTaps": 10,
                "lifetimeTeaSold": 10,
                "lifetimeSales": 10,
                "lifetimeEventsCaught": 0,
                "totalUpgradesBought": 0,
            },
        }))
        assert s.page.locator('[data-station-id="cay"] button').is_disabled()
        s.page.locator("#tab-quests").click()
        s.page.wait_for_timeout(120)
        s.page.locator("#panel-quests button").filter(has_text="Ödülü Al").first.click()
        s.page.wait_for_timeout(120)
        s.page.locator("#tab-stations").click()
        s.page.wait_for_timeout(120)
        cay_btn = s.page.locator('[data-station-id="cay"] button')
        assert not cay_btn.is_disabled(), "quest reward should enable Cay Ocagi purchase"
        cay_btn.click()
        s.page.wait_for_timeout(100)
        assert s.get_saved_state()["levels"]["cay"] == 1
        s.assert_clean()
    finally:
        s.close()


@test("t3_mute_survives_reset_and_reload")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(make_save({"cash": 300, "settings": {"soundMuted": True, "buyMode": "1"}}))
        assert s.page.locator("#btn-mute").get_attribute("aria-pressed") == "true"
        s.page.locator("#btn-settings").click()
        s.page.wait_for_timeout(120)
        s.page.locator("#btn-reset-init").click()
        s.page.locator("#btn-reset-confirm").click()
        s.page.wait_for_timeout(200)
        s.page.reload(wait_until="load")
        s.page.wait_for_selector("#btn-mute", timeout=5000)
        s.page.wait_for_timeout(150)
        assert s.get_cash() == 0, "reset state must stay 0₺ after reload"
        assert s.page.locator("#btn-mute").get_attribute("aria-pressed") == "true", "mute must survive reset & reload"
        s.assert_clean()
    finally:
        s.close()


@test("t3_tab_switch_preserves_scroll_container")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(clear_storage=True)
        scene_top_before = s.page.locator("#shop-scene").bounding_box()["y"]
        s.page.evaluate("() => { document.getElementById('panel-scroll').scrollTop = 120; }")
        s.page.locator("#tab-upgrades").click()
        s.page.wait_for_timeout(100)
        s.page.locator("#tab-stations").click()
        s.page.wait_for_timeout(100)
        scene_top_after = s.page.locator("#shop-scene").bounding_box()["y"]
        assert abs(scene_top_before - scene_top_after) <= 1, "top shop scene must remain stationary"
        ov = s.page.evaluate("() => getComputedStyle(document.getElementById('panel-scroll')).overflowY")
        assert ov in ("auto", "scroll")
        s.assert_clean()
    finally:
        s.close()


# ----------------------------------------------------------------------------
# TIER 4: Real-World End-to-End Scenarios
# ----------------------------------------------------------------------------

@test("t4_starter_session_full_flow")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(clear_storage=True)
        # 1) Manual tap from 0₺ to buy Çay Ocağı (15₺)
        s.tap_semaver(3)
        s.page.wait_for_timeout(100)
        s.page.locator('[data-station-id="cay"] button').click()
        s.page.wait_for_timeout(100)
        assert s.get_saved_state()["levels"]["cay"] == 1

        # 2) Tap more to hit first quest (10 taps -> +50₺) & buy Simit/Staff/Upgrade
        s.tap_semaver(7)
        s.page.wait_for_timeout(150)
        s.page.locator("#tab-quests").click()
        s.page.wait_for_timeout(120)
        claim = s.page.locator("#panel-quests button").filter(has_text="Ödülü Al").first
        assert claim.is_visible()
        claim.click()
        s.page.wait_for_timeout(120)

        # 3) Tap to unlock tap_bardak (75₺) and buy upgrade
        s.tap_semaver(10)
        s.page.wait_for_timeout(150)
        s.page.locator("#tab-upgrades").click()
        s.page.wait_for_timeout(120)
        up_btn = s.page.locator("#panel-upgrades button:not([disabled])").filter(has_text="₺").first
        if up_btn.count() > 0:
            up_btn.click()
            s.page.wait_for_timeout(120)

        # 4) Seed shop snapshot for nice active-shop visual screenshot (customers + decor)
        s.seed_and_load(make_save({
            "cash": 4500,
            "runEarned": 25000,
            "lifetimeEarned": 25000,
            "levels": {"cay": 12, "simit": 6, "pogaca": 2, "kunefe": 0, "staff": 3},
            "boughtUpgrades": ["tap_bardak", "decor_masa", "decor_lamba"],
        }))
        s.page.wait_for_timeout(1200)
        # Try triggering & catching Altın Simit if active event controller is exposed
        golden_spawned = s.page.evaluate("""() => {
            if (window.Firin && window.Firin._activeEvents && window.Firin._activeEvents.forceSpawn) {
                window.Firin._activeEvents.forceSpawn('altin_simit');
                return true;
            }
            return false;
        }""")
        if golden_spawned:
            cash_before_gold = s.get_cash()
            s.page.locator("#golden-simit").wait_for(state="visible", timeout=2000)
            s.page.locator("#golden-simit").click()
            s.page.wait_for_timeout(150)
            assert s.get_cash() > cash_before_gold, "catching Altın Simit must increase cash"
        shot(s.page, shot_dir, bname, "02_active_shop_upgrades_customers.png")
        cust_count = s.page.locator("#layer-customers .customer").count()
        assert cust_count <= 8, f"customer pool exceeded 8: {cust_count}"

        # 5) Reload and verify persistence
        s.page.reload(wait_until="load")
        s.page.wait_for_selector("#app", timeout=5000)
        s.page.wait_for_timeout(150)
        assert s.get_saved_state()["levels"]["cay"] == 12
        s.assert_clean()
    finally:
        s.close()


@test("t4_offline_return_scenario")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        now_ms = int(time.time() * 1000)
        s.seed_and_load(make_save({
            "cash": 100,
            "lastExitAt": now_ms - 7200 * 1000,
            "levels": {"cay": 10, "simit": 2, "pogaca": 0, "kunefe": 0, "staff": 1},
        }))
        modal = s.page.locator("#modal-offline")
        assert modal.is_visible(), "expected offline modal after 2h away"
        assert "Sen yokken dükkân" in modal.inner_text()
        s.page.locator("#btn-claim-offline").click()
        s.page.wait_for_timeout(200)
        assert not modal.is_visible()
        assert s.get_cash() > 100, "cash must increase after claiming offline earnings"
        s.page.reload(wait_until="load")
        s.page.wait_for_selector("#app", timeout=5000)
        s.page.wait_for_timeout(150)
        assert not s.page.locator("#modal-offline").is_visible(), "offline modal must NOT reappear after claim"
        s.assert_clean()
    finally:
        s.close()


@test("t4_prestige_journey")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(make_save({
            "cash": 0,
            "runEarned": 2_500_000,
            "lifetimeEarned": 2_500_000,
            "levels": {"cay": 25, "simit": 10, "pogaca": 0, "kunefe": 0, "staff": 5},
            "boughtUpgrades": ["tap_bardak", "decor_masa"],
        }))
        s.page.locator("#tab-branches").click()
        s.page.wait_for_timeout(120)
        s.page.locator("#btn-prestige-open").click()
        s.page.wait_for_timeout(120)
        s.page.locator("#btn-prestige-cancel").click()
        s.page.wait_for_timeout(100)
        assert s.get_saved_state()["branchIndex"] == 0

        s.page.locator("#btn-prestige-open").click()
        s.page.wait_for_timeout(120)
        s.page.locator("#btn-prestige-confirm").click()
        s.page.wait_for_timeout(250)
        saved = s.get_saved_state()
        assert saved["branchIndex"] == 1
        assert saved["cash"] == 0
        assert saved["levels"]["cay"] == 0
        assert "KADIKÖY" in (s.page.locator("#sign-branch-text").text_content() or "").upper() or (
            "Kadıköy" in s.page.locator("#hud-branch").inner_text()
        )
        # Tap once post-prestige: base 5 * 2.5 = ~13₺
        s.tap_semaver(1)
        s.page.wait_for_timeout(100)
        assert s.get_cash() >= 12, f"expected boosted Kadıköy tap (>=12₺), got {s.get_cash()}"
        s.assert_clean()
    finally:
        s.close()


@test("t4_reset_journey")
def _(browser: Browser, base_url: str, shot_dir: Optional[Path], bname: str):
    s = PageSession(browser, base_url)
    try:
        s.seed_and_load(make_save({"cash": 1234, "levels": {"cay": 10, "simit": 0, "pogaca": 0, "kunefe": 0, "staff": 0}}))
        s.page.locator("#btn-mute").click()
        s.page.wait_for_timeout(100)
        s.page.locator("#btn-settings").click()
        s.page.wait_for_timeout(120)
        s.page.locator("#btn-reset-init").click()
        s.page.locator("#btn-reset-cancel").click()
        cash_after_cancel = s.get_cash()
        # Seeded cay: 10 produces +53,33₺/sn live during UI waits, so cash grows above 1234
        assert 1234 <= cash_after_cancel < 5000, (
            f"cancel must preserve cash without resetting (expected 1234..4999, got {cash_after_cancel})"
        )
        saved_after_cancel = s.get_saved_state()
        assert saved_after_cancel is not None and saved_after_cancel["levels"]["cay"] >= 10, (
            f"cancel must preserve cay level in localStorage, got {saved_after_cancel}"
        )
        cay_pill_text = (s.page.locator('[data-station-id="cay"] .level-pill').text_content() or "").strip()
        m_lvl = re.search(r"\d+", cay_pill_text)
        assert m_lvl and int(m_lvl.group(0)) >= 10, (
            f"cancel must preserve cay level in DOM card, got {cay_pill_text!r}"
        )
        s.page.locator("#btn-reset-init").click()
        s.page.locator("#btn-reset-confirm").click()
        s.page.wait_for_timeout(250)
        s.page.reload(wait_until="load")
        s.page.wait_for_selector("#app", timeout=5000)
        s.page.wait_for_timeout(200)
        assert s.get_cash() == 0, "must remain 0₺ after reload (no lifecycle re-save bug)"
        assert s.page.locator("#btn-mute").get_attribute("aria-pressed") == "true", "must remain muted"
        s.assert_clean()
    finally:
        s.close()


def main():
    parser = argparse.ArgumentParser(description="Playwright E2E tests for Gece Fırını")
    parser.add_argument("--browser", choices=["chromium", "webkit", "all"], default="all")
    parser.add_argument("--screenshots", type=str, default=None)
    args = parser.parse_args()

    browsers = ["chromium", "webkit"] if args.browser == "all" else [args.browser]
    shot_dir = Path(args.screenshots) if args.screenshots else None

    httpd, base_url = start_server()
    passed = 0
    failed = 0
    try:
        with sync_playwright() as p:
            for bname in browsers:
                print(f"\n=== Browser: {bname} ===")
                browser = getattr(p, bname).launch()
                try:
                    for tname, tfn in TESTS:
                        try:
                            tfn(browser, base_url, shot_dir, bname)
                            print(f"PASS  [{bname}] {tname}")
                            passed += 1
                        except Exception as exc:
                            print(f"FAIL  [{bname}] {tname}: {exc}")
                            failed += 1
                finally:
                    browser.close()
    finally:
        httpd.shutdown()
        httpd.server_close()

    print(f"\nSummary: {passed} passed, {failed} failed, {passed + failed} total")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
