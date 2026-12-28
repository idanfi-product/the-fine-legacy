// Sound effects. The sounds are made by scripts/make-sfx.py; this file decides when they play.
// Few on purpose: only where something in the picture moves and would be odd without a sound. No footsteps, no
// background, nothing for picking things up (the user's choice). The table FLAGS listens for the moment a flag is raised.
window.FineSfx = function (game) {
    'use strict';
    const { engine, flags, openAudio, soundOut, hushed } = game;
    const VERSION = 1;
    const LEVEL = { // against the voices, which are at 1
        lock: 0.5, tick: 0.35, padlock: 0.55, rattle: 0.35, drawer: 0.34, stone: 0.55, pry: 0.5,
        'hoist-start': 0.42, hoist: 0.45, coin: 0.4, dig: 0.38, curtain: 0.32, projector: 0.3, gears: 0.4, splash: 0.4, table: 0.42
    };

    // What happened -> [sound, seconds later], ...
    const FLAGS = {
        hoistUnlocked: [['lock', 0], ['hoist-start', 0.5]], slabLifted: [['hoist', 0]], crateOpened: [['pry', 0]], ironstonePlaced: [['stone', 0]],
        blankPageFound: [['drawer', 0]], shedOpened: [['padlock', 0]], planFound: [['stone', 0]], ticketBought: [['coin', 0]], boxDug: [['dig', 0]],
        doorOpened: [['lock', 0]], curtainOpen: [['curtain', 0]], reelGiven: [['projector', 0]],
        drawerUnlocked: [['lock', 0], ['drawer', 1.4]], dialsSolved: [['gears', 0]], domeOpen: [['gears', 0]], starPlaced: [['stone', 0]], partyTable: [['table', 0]]
    };
    // These sound every time they change, both ways
    const CHANGES = { lampOn: 'lock', padlock: 'tick', dolphinJump: 'splash' };

    // Words that need their sound
    const SAID = [
        [/^Something clicks deep inside the plinth/, [['lock', 0.3], ['drawer', 1.1]]]
    ];

    const files = {}, last = {}, long = new Set();
    const heard = []; // the last ones played, for tests
    let enabled = true, seen = null, room = null, now = 0;
    try { if (localStorage.getItem('fineLegacy.sounds') === 'off') enabled = false; } catch (e) {}

    function load(name) {
        const ac = openAudio();
        return ac && (files[name] = files[name] || fetch(`assets/sfx/${name}.mp3?v=${VERSION}`)
            .then(r => r.ok ? r.arrayBuffer() : null).then(d => d && ac.decodeAudioData(d)).catch(() => null));
    }
    const touched = () => !navigator.userActivation || navigator.userActivation.hasBeenActive; // no sound before a click

    async function play(name, after = 0, level = 1, rate = 1) {
        if (!enabled || !LEVEL[name]) return;
        if (last[name] !== undefined && now - last[name] < 0.08 && !after) return; // two at once is one
        last[name] = now;
        heard.push(name); if (heard.length > 60) heard.shift();
        if (!touched()) return;
        const ac = openAudio(), begin = ac && ac.currentTime + after, from = room;
        const sound = ac && await load(name);
        if (!sound || !enabled || room !== from) return;
        const g = ac.createGain(), source = ac.createBufferSource();
        g.gain.value = LEVEL[name] * level;
        source.buffer = sound; source.playbackRate.value = rate;
        source.connect(g).connect(soundOut(ac));
        const late = Math.max(0, ac.currentTime - begin); // still loading when it should have begun
        if (late > sound.duration) return;
        source.start(Math.max(begin, ac.currentTime), sound.duration > 3 ? late : 0);
        if (sound.duration > 2) { const one = { source, g }; long.add(one); source.onended = () => long.delete(one); }
    }
    const cue = (list) => list.forEach(([name, after]) => play(name, after));

    function hush(one, seconds) {
        const ac = openAudio();
        one.g.gain.setTargetAtTime(0, ac.currentTime, seconds / 3);
        one.source.stop(ac.currentTime + seconds);
    }

    const look = () => Object.fromEntries([...Object.keys(FLAGS), ...Object.keys(CHANGES)].map(k => [k, flags[k]]));

    return {
        play, heard,
        said(text) { for (const [words, list] of SAID) if (words.test(text)) cue(list); },
        reset() { seen = null; room = null; }, // a loaded game: everything in it happened long ago
        // Every frame
        update(dt) {
            now += dt;
            const quiet = !enabled || hushed();
            if (room !== engine.currentRoomId) {
                for (const one of long) hush(one, 0.4);
                room = engine.currentRoomId;
            }
            const is = look();
            if (seen && !quiet) {
                const raised = Object.keys(FLAGS).filter(k => is[k] && !seen[k]);
                if (raised.length <= 2) { // more than that is a jump in the story, not something he did
                    raised.forEach(k => cue(FLAGS[k]));
                    for (const k in CHANGES) if (is[k] !== seen[k]) { play(CHANGES[k]); if (CHANGES[k] === 'splash') play('splash', 1.6, 1.15, 0.9); }
                }
            }
            seen = is;
        },
        get enabled() { return enabled; },
        set(on) {
            enabled = on;
            if (!on) for (const one of long) hush(one, 0.2);
            try { localStorage.setItem('fineLegacy.sounds', on ? 'on' : 'off'); } catch (e) {}
        }
    };
};
