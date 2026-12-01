import json, re, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser = p.chromium.launch(channel='msedge', headless=True)
    page = browser.new_page(viewport={'width':1280,'height':900})
    page.on('dialog',lambda d:d.accept())
    page.goto('http://127.0.0.1:3001/index.html')
    page.locator('[data-mode="poetry"]').click()
    frame = page.frame_locator('#poetryFrame')
    frame.locator('.poem-card').first.wait_for()
    for i in range(3):
        frame.locator('.poem-card').nth(i).click()
        frame.locator('#hint').select_option('hidden')
        frame.locator('#reveal').click()
        frame.locator('#play-line').click()
        frame.locator('#stop').click()
        frame.locator('#back').click()
    page.goto('http://127.0.0.1:3001/hanzi.html')
    page.locator('.tale-card').first.wait_for()
    games=page.evaluate('Object.values(HanziPlay.labels).length')
    samples=page.evaluate('Object.keys(HanziPlay.labels).map(type=>HanziLessons.find(l=>l.game.type===type))')
    for lesson in samples:
        page.locator('[data-nav="map"]').click()
        page.locator(f'.tale-card[data-id="{lesson["id"]}"]').click()
        if page.locator('#parent-dialog').is_visible():
            nums=re.search(r'(\d+) × (\d+)',page.locator('#parent-dialog').inner_text())
            page.locator('#gate-answer').fill(str(int(nums[1])*int(nums[2])))
            page.locator('#consent-check').check()
            page.locator('#gate-form [type="submit"]').click()
        page.locator('[data-action="next"]').click()
        for repeat in range(2):
            game=lesson['game']
            if game['type'] in ['fill','route']:
                for i in range(3):page.locator(f'[data-action="play-step"][data-index="{i}"]').click()
            elif game['type']=='reveal':
                for i in range(6):page.locator(f'[data-action="play-reveal"][data-index="{i}"]').click()
            else:
                for i,target in enumerate(game['matches']):
                    page.locator(f'[data-action="play-pick"][data-index="{i}"]').click()
                    page.locator(f'[data-action="play-drop"][data-target="{target}"]').click()
            assert page.locator('[data-action="next"]').is_visible()
            if repeat==0:page.locator('[data-action="play-reset"]').click()
    page.screenshot(path=str(Path(tempfile.gettempdir())/'modules-existing-flows.png'),full_page=True)
    print(json.dumps({'poems':3,'hanzi_types':games,'rounds_each':2,'result':'passed'},ensure_ascii=False))
    browser.close()
