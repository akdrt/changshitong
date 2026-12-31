"""Replay 1/7 recognition on the packaged app with a supplied Android Roboto font."""
import argparse
import base64
import json
from pathlib import Path
from zipfile import ZipFile

from playwright.sync_api import sync_playwright


def verify_photo_dialog(page):
    def click(label):
        page.get_by_role('button', name=label, exact=True).first.click()

    page.evaluate("create('moa','ir');goto(2)")
    click('拍照')
    before = page.evaluate('JSON.stringify(cur.v)')
    with page.expect_file_chooser() as picker:
        click('相册')
    picker.value.set_files({
        'name': 'sample.png', 'mimeType': 'image/png',
        'buffer': base64.b64decode(page.evaluate('window.samplePng')),
    })
    page.wait_for_function("!$('#photoArea').hidden")
    click('识别选区')
    page.wait_for_function("!$('#photoArea button').disabled")
    assert page.locator('#sourceText').input_value() == '1500'
    click('核对单值')
    repeat = page.locator('#photoRepeat')
    repeat.fill('7500')
    assert page.locator('#photoChecked').is_disabled()
    assert page.locator('.capturePanel .primary').is_disabled()
    assert page.evaluate('JSON.stringify(cur.v)') == before
    repeat.fill('1500')
    page.locator('#photoChecked').check()
    click('确认填入')
    assert page.evaluate("cur.v.bodyA === '1500' && !cur.v.bodyB && !cur.v.bodyC")


def verify_tilted_tip(page):
    # At this size, rounding the tip to a full scanline used to give 97.70.
    values = page.evaluate("""async () => {
      const font = new FontFace('VariableRoboto', 'url(/Roboto.ttf)', {weight: '100 900'});
      document.fonts.add(await font.load());
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 67;
      const ctx = canvas.getContext('2d');
      const results = [];
      for (const text of ['91.70', '97.70']) {
        ctx.fillStyle = '#fafafa';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.translate(80, 33.5);
        ctx.rotate(5 * Math.PI / 180);
        ctx.scale(.977, 1);
        ctx.font = '400 40px VariableRoboto';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#191919';
        ctx.fillText(text, 0, 0);
        ctx.restore();
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .91));
        results.push(await recognize(blob, () => {}, true));
      }
      return results;
    }""")
    assert values == ['91.70', '97.70'], values


def run(app, font):
    if app.suffix == '.apk':
        with ZipFile(app) as apk:
            html = apk.read('assets/index.html')
    else:
        html = app.read_bytes()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
        page = browser.new_page(viewport={'width':384, 'height':696})
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.route('http://offline.test/', lambda route: route.fulfill(
            content_type='text/html; charset=utf-8', body=html))
        page.route('http://offline.test/Roboto.ttf', lambda route: route.fulfill(
            content_type='font/ttf', body=font.read_bytes()))
        page.goto('http://offline.test/', timeout=120000)
        page.evaluate("""async () => {
          const font = new FontFace('TestRoboto', 'url(/Roboto.ttf)');
          document.fonts.add(await font.load());
        }""")
        page.context.set_offline(True)
        rows = page.evaluate("""async () => {
          const results = [];
          const canvas = document.createElement('canvas');
          canvas.width = 300;
          canvas.height = 105;
          const ctx = canvas.getContext('2d');
          for (const font of ['TestRoboto', 'sans-serif']) {
            for (const size of [48, 56, 64, 70, 76]) {
              for (const expected of ['1500','7500','1150','1750','7110','7100','150.0','75.00','1000','7000']) {
                ctx.fillStyle = '#fff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.fillStyle = '#000';
                ctx.font = size + 'px ' + font;
                ctx.fillText(expected, 60, 80);
                if (font === 'TestRoboto' && size === 70 && expected === '1500')
                  window.samplePng = canvas.toDataURL().split(',')[1];
                const blob = await new Promise(resolve => canvas.toBlob(resolve));
                const got = await recognize(blob, () => {}, true);
                results.push({font, size, expected, got});
              }
            }
          }
          return results;
        }""")
        verify_tilted_tip(page)
        verify_photo_dialog(page)
        assert not errors, errors
        browser.close()
        return rows


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('font', type=Path, help='Path to the Android Roboto-Regular.ttf used for testing')
    parser.add_argument('--app', type=Path, default=Path('dist/FieldTest-3.0.html'))
    parser.add_argument('--out', type=Path)
    args = parser.parse_args()
    results = run(args.app, args.font)
    if args.out:
        args.out.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf-8')
    failed = [r for r in results if r['got'] != r['expected']]
    assert len(results) == 100 and not failed, (len(failed), failed[:5])
    print('PASS 100 numeric crops, 2 tilted JPEGs and single-photo confirmation with a mismatched re-entry')
