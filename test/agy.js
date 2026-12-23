import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {parseUsage, fetchUsage} from '../codex-claude-usage@gitii.github.io/lib/providers/agy.js';
import {panelWindows, menuWindows} from '../codex-claude-usage@gitii.github.io/lib/usage.js';

export async function testAgy(expect) {
    const groups = [
        {name: 'Claude and GPT models', buckets: [
            {window: 'weekly', remaining_fraction: 0},
            {window: '5h', disabled: true, remaining_fraction: 1},
        ]},
        {name: 'Gemini Models', buckets: [
            {window: 'weekly', remaining_fraction: 0.75, reset_time: '2026-01-01T00:00:00Z'},
            {window: '5h', remaining_fraction: 1},
        ]},
    ];
    const payload = {status: 'SUCCESS', command: {data: {groups}}};
    const result = parseUsage(payload);
    expect(!result.limitReached && result.windows.length === 3, 'agy skips disabled limits');
    expect(menuWindows(result, false).length === 2, 'agy respects per-model visibility');
    const [short, weekly] = panelWindows(result, 'both');
    expect(short.usedPercent === 0 && weekly.resetsAt === 1767225600, 'agy panel order and reset');
    expect(weekly.usedPercent === 25 && panelWindows(result, 'max')[0] === weekly, 'agy Gemini usage');
    expect(result.windows[2].usedPercent === 100, 'agy preserves exhausted third-party quota');
    groups.pop();
    expect(parseUsage(payload).limitReached, 'agy falls back to the available group');
    groups[0].buckets[0].remaining_fraction = null;
    expect(parseUsage(payload).state === 'error', 'agy rejects missing fractions');

    // Isolate CLI discovery from the real PATH and home directory.
    const path = GLib.getenv('PATH');
    const bin = GLib.dir_make_tmp('agy-test-XXXXXX');
    const mock = GLib.build_filenamev([bin, 'agy']);
    try {
        GLib.setenv('PATH', bin, true);
        const run = () => fetchUsage(new Gio.Cancellable());
        expect((await run()).state === 'error', 'agy missing executable');
        GLib.file_set_contents(mock, '#!/bin/sh\n[ "$*" = "usage --json" ] || exit 1\necho \'{"status":"SUCCESS","command":{"data":{"groups":[{"name":"Gemini","buckets":[{"window":"5h","remaining_fraction":1}]}]}}}\'\n');
        Gio.File.new_for_path(mock).set_attribute_uint32('unix::mode', 0o700, Gio.FileQueryInfoFlags.NONE, null);
        expect((await run()).state === 'ok', 'agy executes usage command');
        const cancel = new Gio.Cancellable();
        const pending = fetchUsage(cancel);
        cancel.cancel();
        expect((await pending).state === 'error', 'agy cancellation');
    } finally {
        GLib.setenv('PATH', path, true);
        GLib.unlink(mock);
        GLib.rmdir(bin);
    }
}
