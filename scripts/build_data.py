"""야후 파이낸스에서 QQQ·QLD·TQQQ·^NDX 일별 시세를 받아 data.json을 만든다.

열: d(날짜), px(QQQ 종가, 신호용), m200, m1000(종가 이평선), rQ, rL2, rL3(하루 수익률, 수정주가 기준)
- QQQ 상장 전 종가·이평선은 ^NDX를 QQQ 상장일 비율로 이어 붙인다.
- QLD·TQQQ가 없던 기간은 배수 × QQQ 수익률 − 연 차감률/252 로 합성한다.
"""
import json
import sys
import time
import urllib.request

UA = {"User-Agent": "Mozilla/5.0 (compatible; ch4-9ok/1.0)"}
DRAG2, DRAG3 = 0.0323, 0.0505
START = "1999-01-01"


def fetch(sym):
    url = (f"https://query1.finance.yahoo.com/v8/finance/chart/{sym.replace('^', '%5E')}"
           "?period1=0&period2=9999999999&interval=1d&events=div,split")
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                j = json.load(r)["chart"]["result"][0]
            break
        except Exception as e:  # noqa: BLE001
            if i == 3:
                raise
            print(f"{sym} 재시도: {e}", file=sys.stderr)
            time.sleep(5 * (i + 1))
    ts = j["timestamp"]
    q = j["indicators"]["quote"][0]["close"]
    adj = j["indicators"].get("adjclose", [{}])[0].get("adjclose") or q
    off = j["meta"].get("gmtoffset", -18000)
    out = {}
    for t, c, a in zip(ts, q, adj):
        if c is None or a is None:
            continue
        d = time.strftime("%Y-%m-%d", time.gmtime(t + off))
        out[d] = (c, a)
    return out, time.strftime("%Y-%m-%d", time.gmtime(j["meta"]["firstTradeDate"] + off))


QUOTES = ["QQQ", "QLD", "TQQQ", "VOO", "SPY", "SOXL", "NVDA", "BTC-USD", "KRW=X"]
NAMES = {"Q": "QQQ", "L2": "QLD", "L3": "TQQQ"}
# 원화 일별 종가(지난 data.json 값에 이어 붙여 최근 약 400일 보관): 앱이 '보유' 탭 기준일 뒤의 모으기 매수 수량을 그날 값으로 계산할 때 씀
HIST_KRW = {"BTC": "BTC-KRW"}
# 달러 일별 종가(같은 방식으로 약 400일 보관): '보유 기록'(뱅샐) 평가금액 ÷ 그날 종가로 수량을 거꾸로 구하고, 모으기 회차 수량도 그날 종가로 계산
HIST_USD = {"VOO": "VOO", "NVDA": "NVDA", "QQQ": "QQQ", "QLD": "QLD", "TQQQ": "TQQQ", "SOXL": "SOXL", "SPY": "SPY", "FX": "KRW=X"}


def hist_krw(sym, nd=0):
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{sym}?range=6mo&interval=1d"
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        j = json.load(r)["chart"]["result"][0]
    out = {}
    for t, c in zip(j["timestamp"], j["indicators"]["quote"][0]["close"]):
        if c is not None:
            out[time.strftime("%Y-%m-%d", time.gmtime(t + j["meta"].get("gmtoffset", 0)))] = round(c, nd) if nd else round(c)
    return out


def quote(sym):
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{sym}?range=5d&interval=1d"
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        j = json.load(r)["chart"]["result"][0]
    m = j["meta"]
    closes = [c for c in j["indicators"]["quote"][0]["close"] if c is not None]
    prev = closes[-2] if len(closes) > 1 else m.get("chartPreviousClose")
    px = m.get("regularMarketPrice") or closes[-1]
    return {"price": round(px, 4), "chg": round(px / prev - 1, 5) if prev else None,
            "time": time.strftime("%Y-%m-%d", time.gmtime(m.get("regularMarketTime", 0) + m.get("gmtoffset", 0)))}


def qld_weekly(daily):
    """QLD 주봉(그 주 마지막 거래일 종가)과 120주선·200주선. 마지막 봉은 진행 중인 주일 수 있다."""
    import datetime as _dt
    wk = {}
    for d in sorted(daily):
        y, w_, _ = _dt.date.fromisoformat(d).isocalendar()
        wk[(y, w_)] = (d, daily[d][0])
    w = [wk[k] for k in sorted(wk)]
    ser, hist, cur = [], [], None
    for i in range(len(w)):
        if i < 199:
            continue
        c = w[i][1]
        m120 = sum(x[1] for x in w[i - 119:i + 1]) / 120
        m200 = sum(x[1] for x in w[i - 199:i + 1]) / 200
        z = "above" if c >= m120 else ("between" if c >= m200 else "below")
        if z != cur:
            hist.append([w[i][0], z, round(c, 2)])
            cur = z
        ser.append([w[i][0], round(c, 3), round(m120, 3), round(m200, 3)])
    d, c, m120, m200 = ser[-1]
    # 확정 주봉: 마지막 봉의 주가 끝났으면(뉴욕 기준 그 주 금요일 장 마감 뒤) 마지막 봉, 아니면 그 전 주 봉.
    # 진행 중인 주의 일봉 하나가 120주선 아래로 잠깐 내려가도 '오늘 살 것' 추가분이 뜨지 않게 앱은 이 값으로 판단한다.
    from zoneinfo import ZoneInfo
    now = _dt.datetime.now(ZoneInfo("America/New_York"))
    ld = _dt.date.fromisoformat(d)
    fri = ld + _dt.timedelta(days=4 - ld.weekday())
    done = now.date() > fri or (now.date() == fri and now.hour >= 17)
    cd, cc, c120, c200 = ser[-1] if done else ser[-2]
    cz = "above" if cc >= c120 else ("between" if cc >= c200 else "below")
    conf = {"date": cd, "close": cc, "ma120": c120, "ma200": c200, "zone": cz}
    return {"date": d, "close": c, "ma120": m120, "ma200": m200, "zone": cur, "done": done, "conf": conf,
            "series": ser[-260:], "changes": hist[-20:]}


def rsi_series(c, n=14):
    out = [None] * len(c)
    if len(c) <= n:
        return out
    g = sum(max(c[i] - c[i - 1], 0) for i in range(1, n + 1)) / n
    l = sum(max(c[i - 1] - c[i], 0) for i in range(1, n + 1)) / n
    out[n] = 100 - 100 / (1 + g / l) if l else 100
    for i in range(n + 1, len(c)):
        ch = c[i] - c[i - 1]
        g = (g * (n - 1) + max(ch, 0)) / n
        l = (l * (n - 1) + max(-ch, 0)) / n
        out[i] = 100 - 100 / (1 + g / l) if l else 100
    return out


def dip(daily, dd_th):
    """하락장 매수 지표: RSI(14) ≤ 30, 200일선 이탈, 전고점(종가) 대비 하락률."""
    ds = sorted(daily)
    c = [daily[d][0] for d in ds]
    r = rsi_series(c)
    ser, ath = [], 0
    for i, d in enumerate(ds):
        ath = max(ath, c[i])
        if i >= 199 and i >= len(ds) - 520:
            ser.append([d, round(c[i], 2), round(sum(c[i - 199:i + 1]) / 200, 2), round(r[i], 1), round((c[i] / ath - 1) * 100, 1)])
    d, close, ma200, rv, dd = ser[-1]
    return {"date": d, "close": close, "ma200": ma200, "rsi": rv, "ath": round(ath, 2), "dd": dd, "dd_th": dd_th, "series": ser}


def fear_greed():
    req = urllib.request.Request("https://production.dataviz.cnn.io/index/fearandgreed/graphdata",
                                 headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
                                          "Referer": "https://edition.cnn.com/", "Origin": "https://edition.cnn.com", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=20) as r:
        j = json.load(r)["fear_and_greed"]
    return {"score": round(j["score"], 1), "rating": j.get("rating"), "time": j.get("timestamp")}


# 비트코인 MVRV Z 기준(사용자 결정 2026-12-31): 1.0 그만 사기, 1.5·2.0·2.5에서 3분의 1씩 매도. 1.0 아래는 매주 사기, 0 이하는 저평가
BTC_TH = (1.0, 1.5, 2.0, 2.5)
BTC_RANK = ["low", "mid", "stop", "s1", "s2", "s3"]


def btc_zone(z, price, real):
    z = round(z, 2)
    for t, k in zip(BTC_TH[::-1], BTC_RANK[:1:-1]):
        if z >= t:
            return k
    return "low" if price <= real else "mid"


def btc_changes(pts):
    hist, cur = [], None
    for d, p, real, z in pts:
        k = btc_zone(z, p, real)
        if k != cur:
            hist.append([d, k, round(z, 2)])
            cur = k
    return hist[-20:]


def btc_rezone(m):
    """지난 data.json의 mvrv를 지금 기준으로 다시 매김(기준이 바뀐 직후, 또는 새로 받기에 실패했을 때).
    Z가 t가 되는 가격은 실현가격 + t × 상수라서 저장된 기준 가격 하나로 나머지를 구함."""
    if not m or m.get("th") == list(BTC_TH):
        return m
    t0, p0 = (m["th"][0], m["p"][0]) if m.get("th") else (m["sell"][0], m["p1"])
    m = {k: v for k, v in m.items() if k not in ("sell", "p1", "p2")}
    m.update(zone=btc_zone(m["z"], m["price"], m["real"]), th=list(BTC_TH),
             p=[round(m["real"] + (p0 - m["real"]) * t / t0) for t in BTC_TH], changes=btc_changes(m["series"]))
    return m


def btc_alert(old, new):
    """더 높은 기준(그만 사기·매도)으로 올라갈 때와 저평가에 들어갈 때만 알림 글. 내려갈 때, 저평가 → 사는 구간은 없음.
    old도 btc_rezone으로 지금 기준에 맞춘 것이라, 기준만 바뀌고 Z는 그대로면 알림이 안 감."""
    if not old or not new or old["zone"] == new["zone"]:
        return None
    a, b = old["zone"], new["zone"]
    if b != "low" and not (b in BTC_RANK[2:] and BTC_RANK.index(b) > BTC_RANK.index(a)):
        return None
    nm = {"low": "저평가 구간(Z 0 이하)", "mid": f"사는 구간(Z {BTC_TH[0]:.1f} 아래)", "stop": f"그만 사는 구간(Z {BTC_TH[0]:.1f} 이상)",
          "s1": f"1차 매도 구간(Z {BTC_TH[1]:.1f} 이상)", "s2": f"2차 매도 구간(Z {BTC_TH[2]:.1f} 이상)", "s3": f"3차 매도 구간(Z {BTC_TH[3]:.1f} 이상)"}
    todo = {"low": "지난 사이클에선 바닥 근처였어요. 매주 사기를 이어가요.", "stop": "매주 사던 걸 멈출 때예요.",
            "s1": "처음 가진 양의 3분의 1을 팔 때예요.", "s2": "3분의 1을 더 팔 때예요(합쳐서 3분의 2).", "s3": "남은 걸 모두 팔 때예요."}[b]
    if b in ("s1", "s2", "s3"):
        todo += " 이 단계에서 이미 팔았으면 그대로 두세요."
    return f"비트코인 MVRV Z가 {nm[a]} → {nm[b]}으로 바뀌었어요 ({new['date']} Z {new['z']:.2f}, BTC ${new['price']:,}, 실현가격 ${new['real']:,}). {todo}"


def btc_mvrv():
    """비트코인 MVRV Z-Score: (시가총액 − 실현 시가총액) ÷ 그날까지 시가총액 표준편차.
    Coin Metrics 무료 Community API(키 없음)의 시가총액·MVRV·가격으로 계산. 실현 시가총액 = 시가총액 ÷ MVRV.
    2011년부터 담되, 최근 400일은 매일, 그 전은 주마다(그 주 마지막 날) 한 점. 열: [날짜, 가격, 실현가격, Z]"""
    import datetime as _dt
    url = ("https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc"
           "&metrics=CapMrktCurUSD,CapMVRVCur,PriceUSD&page_size=10000&start_time=2010-01-01")
    rows = []
    while url:
        for i in range(4):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                    j = json.load(r)
                break
            except Exception as e:  # noqa: BLE001
                if i == 3:
                    raise
                print(f"MVRV 재시도: {e}", file=sys.stderr)
                time.sleep(5 * (i + 1))
        rows += j.get("data", [])
        url = j.get("next_page_url")
    n, mean, m2, out = 0, 0.0, 0.0, []
    for x in rows:
        try:
            mc, mv, p = float(x["CapMrktCurUSD"]), float(x["CapMVRVCur"]), float(x["PriceUSD"])
        except (KeyError, TypeError, ValueError):
            continue
        if not (mc > 0 and mv > 0 and p > 0):
            continue
        n += 1
        d = mc - mean
        mean += d / n
        m2 += d * (mc - mean)
        sd = (m2 / n) ** 0.5
        out.append((x["time"][:10], p, p / mv, (mc - mc / mv) / sd if sd else 0.0))
        pz = {t: round(p * (mc / mv + t * sd) / mc) for t in BTC_TH}  # 오늘 표준편차로 Z가 t가 되는 가격(대략)
    s = [a for a in out if a[0] >= "2011-01-01"]
    cut = s[-400][0]
    wk = lambda d: _dt.date.fromisoformat(d).isocalendar()[:2]
    rd = lambda v: round(v) if v >= 100 else round(v, 2)
    pts = [a for i, a in enumerate(s)
           if a[0] >= cut or i + 1 == len(s) or wk(s[i + 1][0]) != wk(a[0]) or s[i + 1][0] >= cut]
    ser = [[a[0], rd(a[1]), rd(a[2]), round(a[3], 2)] for a in pts]
    last = ser[-1]
    return {"date": last[0], "price": last[1], "real": last[2], "z": last[3], "zone": btc_zone(pts[-1][3], pts[-1][1], pts[-1][2]), "th": list(BTC_TH), "p": [pz[t] for t in BTC_TH],
            "max": max(a[3] for a in ser), "series": ser, "changes": btc_changes(pts)}


QZ_TH = (-2.0, -2.5, 2.0)  # 저평가, 강한 저평가, 과열 (QQQ 200일선 Z, 1990~2026 백테스트로 정함 2026-12-15)
QZ_WIN = 2520  # 평균·표준편차를 구하는 기간: 최근 10년(거래일)
QZ_REARM = -1.5  # 저평가 알림을 보낸 뒤 Z가 이 위로 올라와야 다음 알림


def qqq_z(days, px, win=QZ_WIN, start="1995-01-01"):
    """QQQ 200일선 이격도 Z-Score: 이격도 = ln(종가 ÷ 200일선), Z = (오늘 이격도 − 최근 10년 평균) ÷ 최근 10년 표준편차.
    QQQ 상장 전은 ^NDX를 이어 붙인 값. 1995년부터 담되 최근 400일은 매일, 그 전은 주마다 한 점. 열: [날짜, 종가, 200일선, Z]
    보유 종목 Z(hold_z)도 같은 함수: win = 10년치 거래일 수(코인은 365일×10), start = 담기 시작할 날"""
    import datetime as _dt
    import math
    n, s, out, buf, s1, s2 = len(px), 0.0, [], [], 0.0, 0.0
    for i in range(n):
        s += px[i]
        if i >= 200:
            s -= px[i - 200]
        if i < 199:
            continue
        m = s / 200
        dv = math.log(px[i] / m)
        buf.append(dv)
        s1 += dv
        s2 += dv * dv
        if len(buf) > win:
            x = buf.pop(0)
            s1 -= x
            s2 -= x * x
        k = len(buf)
        if k < 500:
            continue
        mu = s1 / k
        sd = max(s2 / k - mu * mu, 1e-12) ** 0.5
        out.append((days[i], px[i], m, (dv - mu) / sd, mu, sd))
    s = [a for a in out if a[0] >= start]
    cut = s[-min(400, len(s))][0]
    wk = lambda d: _dt.date.fromisoformat(d).isocalendar()[:2]
    lo, lo2, hot = QZ_TH
    zn = lambda z: "low2" if z <= lo2 else ("low" if z <= lo else ("hot" if z >= hot else "mid"))
    # 400일 전까지는 주마다 한 점: 바닥·꼭대기가 빠지지 않게 그 주에서 |Z|가 가장 큰 날
    pts, wbuf = [], []
    for a in s:
        if a[0] >= cut:
            if wbuf:
                pts.append(max(wbuf, key=lambda x: abs(x[3])))
                wbuf = []
            pts.append(a)
        else:
            if wbuf and wk(wbuf[-1][0]) != wk(a[0]):
                pts.append(max(wbuf, key=lambda x: abs(x[3])))
                wbuf = []
            wbuf.append(a)
    ser = [[a[0], round(a[1], 2), round(a[2], 2), round(a[3], 2)] for a in pts]
    hist, cur = [], None
    for a in pts:
        z = zn(round(a[3], 2))
        if z != cur:
            hist.append([a[0], z, round(a[3], 2)])
            cur = z
    a = s[-1]
    cur = zn(round(a[3], 2))
    at = lambda t: round(a[2] * math.exp(a[4] + t * a[5]), 2)  # 오늘 200일선·평균·표준편차로 Z가 t가 되는 가격(대략)
    full = min(len(buf), win)  # 오늘 Z를 구한 기간(거래일). win보다 짧으면 상장 10년이 안 된 종목
    return {"date": a[0], "price": round(a[1], 2), "ma": round(a[2], 2), "z": round(a[3], 2), "zone": cur, "th": list(QZ_TH),
            "z_from": s[0][0], "win": full, "win_full": win, "yrs": round(full / (win / 10), 1),
            # 앱이 현재가로 오늘 Z를 다시 구할 때 씀: 최근 200일 종가, 로그 이격도 평균·표준편차(반올림 안 한 값)
            "tail": [round(v, 4) for v in px[-200:]], "mu": round(a[4], 6), "sdl": round(a[5], 6),
            "mean": round(math.exp(a[4]) * 100 - 100, 1), "sd": round(a[5] * 100, 1),
            "p_low": at(lo), "p_low2": at(lo2), "p_hot": at(hot), "series": ser, "changes": hist[-20:]}


# 보유 종목 200일선 Z: 앱이 '보유' 탭 종목 중 여기 있는 것만 골라 보여줌. 공개 저장소라 티커만 적고 수량·금액은 절대 안 넣음
# 키 = 앱 종목 이름(budget.js symOf), 값 = (야후 티커, 10년치 거래일 수). QQQ는 위 qz(나스닥100 이어 붙인 값)를 그대로 씀
HOLD_Z = {"VOO": ("VOO", 2520), "SPY": ("SPY", 2520), "NVDA": ("NVDA", 2520), "QLD": ("QLD", 2520),
          "TQQQ": ("TQQQ", 2520), "SOXL": ("SOXL", 2520), "BTC": ("BTC-USD", 3650)}
HOLD_Z_START = "2008-01-01"  # 그래프에 담는 시작(파일 크기 때문에). 계산은 상장일부터


def hold_z(path):
    try:
        old = json.load(open(path)).get("zs") or {}
    except Exception:  # noqa: BLE001
        old = {}
    out = {}
    for k, (sym, win) in HOLD_Z.items():
        try:
            d, _ = fetch(sym)
            ds = sorted(d)
            out[k] = qqq_z(ds, [d[x][0] for x in ds], win, HOLD_Z_START)
            out[k]["sym"] = sym
        except Exception as e:  # noqa: BLE001  실패하면 지난 값 그대로 둠
            print(f"{sym} Z 실패: {e}", file=sys.stderr)
            if k in old:
                out[k] = old[k]
    return out


def zone(r):
    return "Q" if r[1] >= r[2] else ("L2" if r[1] >= r[3] else "L3")


def main(path):
    qqq, qqq_from = fetch("QQQ")
    ndx, _ = fetch("^NDX")
    qld, qld_from = fetch("QLD")
    tqqq, tqqq_from = fetch("TQQQ")
    qd = sorted(qqq)
    first = qd[0]
    k = qqq[first][0] / ndx[first][0]
    ka = qqq[first][1] / ndx[first][0]
    days = sorted(d for d in ndx if d < first) + qd
    px, adj = [], []
    for d in days:
        if d < first:
            px.append(ndx[d][0] * k)
            adj.append(ndx[d][0] * ka)
        else:
            px.append(qqq[d][0])
            adj.append(qqq[d][1])

    def ma(n, i):
        return sum(px[i - n + 1:i + 1]) / n

    rows = []
    for i, d in enumerate(days):
        if d < START or i < 1000:
            continue
        rq = adj[i] / adj[i - 1] - 1
        p = days[i - 1]
        r2 = qld[d][1] / qld[p][1] - 1 if d in qld and p in qld else 2 * rq - DRAG2 / 252
        r3 = tqqq[d][1] / tqqq[p][1] - 1 if d in tqqq and p in tqqq else 3 * rq - DRAG3 / 252
        rows.append([d, round(px[i], 3), round(ma(200, i), 3), round(ma(1000, i), 3),
                     round(rq, 6), round(r2, 6), round(r3, 6)])
    # 신호 기록: 살 종목 구간이 바뀐 날과 QQQ 종가 신고가(레버리지 → QQQ 스위칭) 날
    changes, cur, ath = [], None, 0
    for r in rows:
        z = zone(r)
        if z != cur:
            changes.append([r[0], NAMES[z], r[1]])
            cur = z
    ath_d = None
    for r in rows:
        if r[1] >= ath:
            ath, ath_d = r[1], r[0]
    quotes = {}
    for q in QUOTES:
        try:
            quotes[q] = quote(q)
        except Exception as e:  # noqa: BLE001
            print(f"{q} 시세 실패: {e}", file=sys.stderr)
    try:
        hist = json.load(open(path)).get("hist") or {}
    except Exception:  # noqa: BLE001
        hist = {}
    for k, sym, nd in [(k, v, 0) for k, v in HIST_KRW.items()] + [(k, v, 4) for k, v in HIST_USD.items()]:
        try:
            h = {**hist.get(k, {}), **hist_krw(sym, nd)}
            hist[k] = dict(sorted(h.items())[-400:])
        except Exception as e:  # noqa: BLE001  실패하면 지난 값 그대로 둠
            print(f"{sym} 일별 시세 실패: {e}", file=sys.stderr)
    try:
        qw = qld_weekly(qld)
    except Exception as e:  # noqa: BLE001
        print(f"QLD 주봉 실패: {e}", file=sys.stderr)
        qw = None
    dips = {}
    try:
        spy, _ = fetch("SPY")
        vix, _ = fetch("^VIX")
        dips = {"SPY": dip(spy, -14), "QQQ": dip(qqq, -20), "VIX": {"date": max(vix), "close": round(vix[max(vix)][0], 2)}}
    except Exception as e:  # noqa: BLE001
        print(f"하락장 지표 실패: {e}", file=sys.stderr)
    try:
        dips["FG"] = fear_greed()
    except Exception as e:  # noqa: BLE001
        print(f"공포탐욕 실패: {e}", file=sys.stderr)
        dips["FG"] = None
    try:
        old_btc = btc_rezone(json.load(open(path)).get("mvrv"))
    except Exception:  # noqa: BLE001
        old_btc = None
    try:
        mvrv = btc_mvrv()
    except Exception as e:  # noqa: BLE001  실패하면 지난 값 그대로 둠
        print(f"MVRV 실패: {e}", file=sys.stderr)
        mvrv = old_btc
    try:
        qz = qqq_z(days, px)
    except Exception as e:  # noqa: BLE001
        print(f"QQQ Z 실패: {e}", file=sys.stderr)
        qz = None
    zs = hold_z(path)
    try:
        prev = json.load(open(path))["meta"]
    except Exception:  # noqa: BLE001
        prev = {}
    last = rows[-1]
    signal = NAMES[zone(last)]
    alert = []
    if prev.get("signal") and prev["signal"] != signal:
        alert.append(f"살 종목이 {prev['signal']} → {signal}로 바뀌었어요 ({last[0]} 종가 ${last[1]:.2f}, 200일선 ${last[2]:.2f}, 1000일선 ${last[3]:.2f}).")
    if ath_d == last[0] and prev.get("ath_date") != last[0]:
        alert.append(f"QQQ 종가 신고가예요 ({last[0]} ${last[1]:.2f}). 전략대로면 가진 QLD·TQQQ를 전부 팔아서 QQQ로 옮길 날이에요.")
    # 곧 매도: 신고가 3% 안으로 새로 들어오면 한 번 알림(신고가 날 자체는 위 알림)
    # 신고가 당일도 '3% 안'으로 저장해서, 신고가 다음 날 조금 내린 걸 '새로 들어옴'으로 보지 않음
    near_ath = last[1] >= ath * 0.97
    if near_ath and ath_d != last[0] and not prev.get("near_ath"):
        alert.append(f"곧 매도 신호예요: QQQ 종가 ${last[1]:.2f}가 신고가 ${ath:.2f}까지 {(ath / last[1] - 1) * 100:.1f}% 남았어요. 종가가 넘는 날 가진 QLD·TQQQ를 전부 QQQ로 옮겨요.")
    zn ={"above": "120주선 위(대기)", "between": "120주선 아래(매수 구간)", "below": "200주선 아래(강한 매수 구간)"}
    if qw and prev.get("qldw_zone") and prev["qldw_zone"] != qw["zone"]:
        alert.append(f"QLD 주봉이 {zn[prev['qldw_zone']]} → {zn[qw['zone']]}로 바뀌었어요 (QLD ${qw['close']:.2f}, 120주선 ${qw['ma120']:.2f}, 200주선 ${qw['ma200']:.2f}).")
    ba = btc_alert(old_btc, mvrv)
    if ba:
        alert.append(ba)
    # QQQ 200일선 Z: 저평가·강한 저평가로 내려갈 때만 알림(과열은 매도 신호가 아니라서 알림 안 함)
    # 경계를 오르내려도 한 번 내려간 동안엔 구간마다 한 번만: Z가 QZ_REARM 위로 올라와야 다시 알림
    qn = {"low": f"저평가(Z {QZ_TH[0]:g} 이하)", "low2": f"강한 저평가(Z {QZ_TH[1]:g} 이하)", "mid": "보통", "hot": f"과열(Z {QZ_TH[2]:g} 이상)"}
    qr = ["low2", "low", "mid", "hot"]
    pq, qa = prev.get("qz_zone"), prev.get("qz_alerted")
    if qz:
        if qz["z"] > QZ_REARM:
            qa = None
        elif pq in qn and qz["zone"] in ("low", "low2") and (qa is None or qr.index(qz["zone"]) < qr.index(qa)):
            alert.append(f"QQQ 200일선 Z-Score가 {qn[qz['zone']]} 구간에 들어왔어요 ({qz['date']} Z {qz['z']:.2f}, QQQ ${qz['price']:.2f}, 200일선 ${qz['ma']:.2f}). 많이 내린 구간이라 나눠 사기 좋은 때지만, 들어온 뒤 더 내린 적도 많아요(2000·2008·2022년).")
            qa = qz["zone"]
        elif qz["zone"] in ("low", "low2") and pq not in qn:
            qa = qz["zone"]  # 첫 실행: 지금 구간은 알린 것으로
    if alert:
        with open("signal_alert.md", "w") as f:
            f.write("\n\n".join(alert) + "\n\n앱: https://syntech-3rror.github.io/ch4-9ok/#invest\n")
    data = {
        "meta": {"qld_real_from": qld_from, "tqqq_real_from": tqqq_from, "qqq_real_from": qqq_from,
                 "drag2": DRAG2, "drag3": DRAG3, "last": rows[-1][0],
                 "updated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                 "signal": signal, "ath": ath, "ath_date": ath_d, "near_ath": near_ath, "qldw_zone": qw["zone"] if qw else prev.get("qldw_zone"),
                 "btc_zone": mvrv["zone"] if mvrv else prev.get("btc_zone"),
                 "qz_zone": qz["zone"] if qz else prev.get("qz_zone"), "qz_alerted": qa if qz else prev.get("qz_alerted")},
        "qldw": qw,
        "dips": dips,
        "mvrv": mvrv,
        "qz": qz,
        "zs": zs,
        "quotes": quotes,
        "hist": hist,
        "changes": changes[-40:],
        "cols": ["d", "px", "m200", "m1000", "rQ", "rL2", "rL3"],
        "rows": rows,
    }
    with open(path, "w") as f:
        json.dump(data, f, separators=(",", ":"))
    print(f"{len(rows)}행, 마지막 {rows[-1]}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "data.json")
