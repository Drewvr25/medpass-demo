(() => {
  // Custom on-brand thick-ink pastel animated icons for Calma / MedPass.
  // Matches the chunky #181817 ink + flat editorial pastel palette and
  // Wreck-It Ralph / retro-arcade stepped animation rhythm.

  const STYLE_ID = 'calma-custom-icons-css';
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .c-ico {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        vertical-align: -0.22em;
        flex-shrink: 0;
        line-height: 1;
      }
      .c-ico svg {
        width: 100%;
        height: 100%;
        display: block;
        overflow: visible;
      }

      /* 1. BELL — snappy retro-arcade chime swing + flashing sound arcs */
      @keyframes cBellSwing {
        0%, 100% { transform: rotate(0deg); }
        16% { transform: rotate(-16deg); }
        32% { transform: rotate(15deg); }
        48% { transform: rotate(-10deg); }
        64% { transform: rotate(7deg); }
        78% { transform: rotate(0deg); }
      }
      @keyframes cBellWaves {
        0%, 14%, 72%, 100% { opacity: 0; transform: scale(0.85); }
        22%, 58% { opacity: 1; transform: scale(1.06); }
      }
      .c-ico--bell .c-bell-body {
        transform-origin: 12px 4px;
        animation: cBellSwing 2.2s steps(6, end) infinite;
      }
      .c-ico--bell .c-bell-waves {
        transform-origin: 12px 11px;
        animation: cBellWaves 2.2s steps(2, end) infinite;
      }

      /* 2. LOCK — firm shackle click + sparkle twinkle */
      @keyframes cLockClick {
        0%, 74%, 100% { transform: translateY(0); }
        82% { transform: translateY(-1.6px); }
        90% { transform: translateY(0.6px); }
      }
      @keyframes cTwinkle {
        0%, 45%, 100% { opacity: 0.2; transform: scale(0.7); }
        55%, 85% { opacity: 1; transform: scale(1.15); }
      }
      .c-ico--lock .c-lock-shackle {
        animation: cLockClick 2.8s steps(2, end) infinite;
      }
      .c-ico--lock .c-glint,
      .c-ico--keylock .c-glint,
      .c-ico--shield .c-glint {
        transform-origin: 19px 5px;
        animation: cTwinkle 2.2s steps(2, end) infinite;
      }

      /* 3. UNLOCK — happy pop open + rays */
      @keyframes cUnlockPop {
        0%, 100% { transform: translateY(0) rotate(0deg); }
        45% { transform: translateY(-1.8px) rotate(-6deg); }
        70% { transform: translateY(-0.5px) rotate(0deg); }
      }
      .c-ico--unlock .c-unlock-shackle {
        transform-origin: 8px 11px;
        animation: cUnlockPop 2.4s steps(3, end) infinite;
      }

      /* 4. KEYLOCK — mini safety key bob & turn */
      @keyframes cKeyTurn {
        0%, 60%, 100% { transform: translateX(0) rotate(0deg); }
        74% { transform: translateX(-1.5px) rotate(-14deg); }
        88% { transform: translateX(0) rotate(8deg); }
      }
      .c-ico--keylock .c-key-arm {
        transform-origin: 18px 15px;
        animation: cKeyTurn 2.5s steps(3, end) infinite;
      }

      /* 5. PIN — cute retro-arcade map pin hop */
      @keyframes cPinHop {
        0%, 64%, 100% { transform: translateY(0); }
        76% { transform: translateY(-3px); }
        88% { transform: translateY(0.5px); }
      }
      @keyframes cPinShadow {
        0%, 64%, 100% { transform: scaleX(1); opacity: 0.45; }
        76% { transform: scaleX(0.65); opacity: 0.22; }
      }
      .c-ico--pin .c-pin-head {
        animation: cPinHop 2.1s steps(3, end) infinite;
      }
      .c-ico--pin .c-pin-shadow {
        transform-origin: 12px 21.5px;
        animation: cPinShadow 2.1s steps(3, end) infinite;
      }

      /* 6. HELP — playful bubble bounce + ? tilt */
      @keyframes cHelpBob {
        0%, 60%, 100% { transform: translateY(0) rotate(0deg); }
        72% { transform: translateY(-1.8px) rotate(-8deg); }
        86% { transform: translateY(-1.2px) rotate(8deg); }
      }
      .c-ico--help .c-help-mark {
        transform-origin: 12px 11px;
        animation: cHelpBob 2.4s steps(3, end) infinite;
      }

      /* 7. ALARM — twin bell buzz + ticking clock hand */
      @keyframes cAlarmBuzz {
        0%, 62%, 100% { transform: rotate(0deg); }
        70% { transform: rotate(-9deg); }
        78% { transform: rotate(9deg); }
        86% { transform: rotate(-7deg); }
        94% { transform: rotate(7deg); }
      }
      @keyframes cClockTick {
        0%, 49% { transform: rotate(0deg); }
        50%, 100% { transform: rotate(45deg); }
      }
      .c-ico--alarm .c-alarm-body {
        transform-origin: 12px 13px;
        animation: cAlarmBuzz 2.4s steps(4, end) infinite;
      }
      .c-ico--alarm .c-alarm-hand {
        transform-origin: 12px 13px;
        animation: cClockTick 1.6s steps(2, end) infinite;
      }

      /* 8. ALERT — emphatic exclamation hop + ticks */
      @keyframes cAlertBang {
        0%, 55%, 100% { transform: translateY(0); }
        70% { transform: translateY(-1.8px); }
        85% { transform: translateY(0.4px); }
      }
      .c-ico--alert .c-alert-bang {
        animation: cAlertBang 1.9s steps(2, end) infinite;
      }
      .c-ico--alert .c-alert-rays {
        animation: cTwinkle 1.9s steps(2, end) infinite;
      }

      /* 9. STOP — firm 2-step retro octagon pulse */
      @keyframes cStopPulse {
        0%, 55%, 100% { transform: scale(1); }
        70% { transform: scale(1.09); }
        85% { transform: scale(0.97); }
      }
      .c-ico--stop .c-stop-oct {
        transform-origin: 12px 12px;
        animation: cStopPulse 1.6s steps(2, end) infinite;
      }

      /* 10. VITALS — lub-dub heart & ECG pulse */
      @keyframes cHeartBeat {
        0%, 52%, 100% { transform: scale(1); }
        62% { transform: scale(1.16); }
        72% { transform: scale(0.98); }
        82% { transform: scale(1.12); }
      }
      .c-ico--vitals .c-heart-core {
        transform-origin: 12px 12.5px;
        animation: cHeartBeat 1.8s steps(3, end) infinite;
      }

      /* 11. DECLINE — gentle stepped nod */
      @keyframes cSoftPop {
        0%, 60%, 100% { transform: scale(1); }
        80% { transform: scale(1.08); }
      }
      .c-ico--decline .c-decline-core {
        transform-origin: 12px 12px;
        animation: cSoftPop 2.4s steps(2, end) infinite;
      }

      /* 12. SHIELD & 13. CHECK — celebratory check bounce */
      @keyframes cCheckPop {
        0%, 62%, 100% { transform: scale(1); }
        76% { transform: scale(1.14) translateY(-0.8px); }
        90% { transform: scale(0.97); }
      }
      .c-ico--shield .c-check-mark,
      .c-ico--check .c-check-mark {
        transform-origin: 12px 12px;
        animation: cCheckPop 2.5s steps(2, end) infinite;
      }

      /* 14. STREAK & 19. SPARKLE — 4-step retro star twinkle */
      @keyframes cStarShine {
        0%, 100% { transform: scale(1) rotate(0deg); }
        33% { transform: scale(1.14) rotate(10deg); }
        66% { transform: scale(0.94) rotate(-8deg); }
      }
      .c-ico--streak .c-star-main,
      .c-ico--sparkle .c-star-main {
        transform-origin: 12px 12px;
        animation: cStarShine 2.0s steps(3, end) infinite;
      }
      .c-ico--streak .c-star-dot,
      .c-ico--sparkle .c-star-dot {
        transform-origin: 19px 5px;
        animation: cTwinkle 1.5s steps(2, end) infinite;
      }

      /* 15. PILL — cute capsule bounce & tilt */
      @keyframes cPillBounce {
        0%, 58%, 100% { transform: translateY(0) rotate(0deg); }
        74% { transform: translateY(-2.2px) rotate(-10deg); }
        88% { transform: translateY(0) rotate(6deg); }
      }
      .c-ico--pill .c-pill-body {
        transform-origin: 12px 12px;
        animation: cPillBounce 2.3s steps(3, end) infinite;
      }

      /* 16. CALENDAR — crisp check pop */
      .c-ico--calendar .c-cal-check {
        transform-origin: 12px 15px;
        animation: cCheckPop 2.6s steps(2, end) infinite;
      }

      /* 17. HOME — subtle cozy puff */
      @keyframes cHomePuff {
        0%, 100% { opacity: 0.35; transform: translateY(0); }
        50% { opacity: 1; transform: translateY(-2px); }
      }
      .c-ico--home .c-home-plus {
        animation: cHomePuff 2.4s steps(2, end) infinite;
      }

      /* 18. USERS — twin stumpy heads alternating bob */
      @keyframes cHeadA {
        0%, 50%, 100% { transform: translateY(0); }
        25% { transform: translateY(-1.4px); }
      }
      @keyframes cHeadB {
        0%, 50%, 100% { transform: translateY(0); }
        75% { transform: translateY(-1.4px); }
      }
      .c-ico--users .c-user-a { animation: cHeadA 2.2s steps(2, end) infinite; }
      .c-ico--users .c-user-b { animation: cHeadB 2.2s steps(2, end) infinite; }

      /* 20. CHAT — 3 retro-arcade bouncing typing dots */
      @keyframes cDot1 { 0%, 60%, 100% { transform: translateY(0); } 20% { transform: translateY(-2px); } }
      @keyframes cDot2 { 0%, 20%, 80%, 100% { transform: translateY(0); } 40% { transform: translateY(-2px); } }
      @keyframes cDot3 { 0%, 40%, 100% { transform: translateY(0); } 60% { transform: translateY(-2px); } }
      .c-ico--chat .c-dot-1 { animation: cDot1 1.6s steps(2, end) infinite; }
      .c-ico--chat .c-dot-2 { animation: cDot2 1.6s steps(2, end) infinite; }
      .c-ico--chat .c-dot-3 { animation: cDot3 1.6s steps(2, end) infinite; }

      /* 21. WELCOME — twinkling window card */
      .c-ico--welcome .c-glint {
        transform-origin: 18px 15px;
        animation: cTwinkle 2.2s steps(2, end) infinite;
      }

      /* Reduced motion respect */
      @media (prefers-reduced-motion: reduce) {
        .c-ico * { animation: none !important; }
      }
    `;
    document.head.appendChild(style);
  }

  const ICONS = {
    bell: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <g class="c-bell-waves" stroke="#181817" stroke-width="2" stroke-linecap="round">
          <path d="M2.6 8.2c-.8 1.5-.8 3.5 0 5"/>
          <path d="M21.4 8.2c.8 1.5.8 3.5 0 5"/>
        </g>
        <g class="c-bell-body">
          <circle cx="12" cy="18.6" r="2.1" fill="#F0A990" stroke="#181817" stroke-width="2"/>
          <path d="M12 3.2c-3.7 0-6.2 2.7-6.2 6.6v3.2l-1.5 2.4c-.3.5 0 1.2.7 1.2h14c.7 0 1-.7.7-1.2l-1.5-2.4V9.8c0-3.9-2.5-6.6-6.2-6.6Z" fill="#FBE58D" stroke="#181817" stroke-width="2.1" stroke-linejoin="round"/>
          <path d="M9.4 9.5c0-1.6.9-2.8 2.2-3.2" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/>
        </g>
      </svg>`,

    lock: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path class="c-lock-shackle" d="M8 10.5V7.4a4 4 0 0 1 8 0v3.1" stroke="#181817" stroke-width="2.3" stroke-linecap="round"/>
        <rect x="4.8" y="10.2" width="14.4" height="10.6" rx="3.2" fill="#B8E6D0" stroke="#181817" stroke-width="2.1"/>
        <circle cx="12" cy="14.7" r="1.4" fill="#181817"/>
        <path d="M12 16v2.1" stroke="#181817" stroke-width="2" stroke-linecap="round"/>
        <path class="c-glint" d="M19.2 3.2v3M17.7 4.7h3" stroke="#181817" stroke-width="1.7" stroke-linecap="round"/>
      </svg>`,

    unlock: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path class="c-unlock-shackle" d="M8 10.5V7.2a4 4 0 0 1 7.6-1.7" stroke="#181817" stroke-width="2.3" stroke-linecap="round"/>
        <rect x="4.8" y="10.2" width="14.4" height="10.6" rx="3.2" fill="#B8E6D0" stroke="#181817" stroke-width="2.1"/>
        <path d="M9.2 15.5l2 2 3.8-4" stroke="#181817" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`,

    keylock: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M6.5 10.5V7.6a3.5 3.5 0 0 1 7 0v2.9" stroke="#181817" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="3.5" y="10.3" width="13" height="10.2" rx="3" fill="#FBE58D" stroke="#181817" stroke-width="2.1"/>
        <g class="c-key-arm">
          <circle cx="18.2" cy="15.2" r="3.2" fill="#181817"/>
          <path d="M18.2 13.8v2.8M16.8 15.2h2.8" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round"/>
          <path d="M15 15.2H9.2" stroke="#181817" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M10.8 15.2v2.1" stroke="#181817" stroke-width="2" stroke-linecap="round"/>
        </g>
        <path class="c-glint" d="M19.5 3.5v2.8M18.1 4.9h2.8" stroke="#181817" stroke-width="1.7" stroke-linecap="round"/>
      </svg>`,

    pin: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <ellipse class="c-pin-shadow" cx="12" cy="21.4" rx="4.2" ry="1.4" fill="#181817"/>
        <g class="c-pin-head">
          <path d="M12 2.4c-4.1 0-7.2 3.1-7.2 7.1 0 4.8 7.2 10.4 7.2 10.4s7.2-5.6 7.2-10.4c0-4-3.1-7.1-7.2-7.1Z" fill="#F0A990" stroke="#181817" stroke-width="2.1" stroke-linejoin="round"/>
          <circle cx="12" cy="9.4" r="3.1" fill="#FFFFFF" stroke="#181817" stroke-width="1.8"/>
          <path d="M12 7.9v3M10.5 9.4h3" stroke="#181817" stroke-width="1.6" stroke-linecap="round"/>
        </g>
      </svg>`,

    help: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3" y="3" width="18" height="16.5" rx="6" fill="#F3C8DB" stroke="#181817" stroke-width="2.1"/>
        <path d="M8.5 19.3l-2.4 2.5.4-3.2" fill="#F3C8DB" stroke="#181817" stroke-width="2" stroke-linejoin="round"/>
        <g class="c-help-mark">
          <path d="M9.6 8.8a2.5 2.5 0 0 1 4.7 1.1c0 1.6-2.3 1.9-2.3 3.2" stroke="#181817" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="12" cy="16" r="1.2" fill="#181817"/>
        </g>
      </svg>`,

    alarm: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <g class="c-alarm-body">
          <path d="M4.2 5.4l3-2.2M19.8 5.4l-3-2.2" stroke="#181817" stroke-width="2.3" stroke-linecap="round"/>
          <circle cx="12" cy="13" r="7.5" fill="#F3C8DB" stroke="#181817" stroke-width="2.1"/>
          <circle cx="12" cy="13" r="5" fill="#FFFFFF"/>
          <path d="M12 9.5V13" stroke="#181817" stroke-width="2.1" stroke-linecap="round"/>
          <path class="c-alarm-hand" d="M12 13l2.8 1.6" stroke="#181817" stroke-width="2.1" stroke-linecap="round"/>
          <path d="M7.2 19.6l-1.4 1.8M16.8 19.6l1.4 1.8" stroke="#181817" stroke-width="2.1" stroke-linecap="round"/>
        </g>
      </svg>`,

    alert: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M10.4 4.1L2.9 17.6c-.7 1.2.2 2.8 1.6 2.8h15c1.4 0 2.3-1.6 1.6-2.8L13.6 4.1c-.7-1.3-2.5-1.3-3.2 0Z" fill="#F0A990" stroke="#181817" stroke-width="2.1" stroke-linejoin="round"/>
        <g class="c-alert-bang">
          <path d="M12 9.2v4.6" stroke="#181817" stroke-width="2.4" stroke-linecap="round"/>
          <circle cx="12" cy="17.1" r="1.3" fill="#181817"/>
        </g>
        <g class="c-alert-rays" stroke="#181817" stroke-width="1.8" stroke-linecap="round">
          <path d="M4.2 4.6l1.4 1.1M19.8 4.6l-1.4 1.1"/>
        </g>
      </svg>`,

    stop: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <g class="c-stop-oct">
          <polygon points="8.2,2.6 15.8,2.6 21.4,8.2 21.4,15.8 15.8,21.4 8.2,21.4 2.6,15.8 2.6,8.2" fill="#F28B82" stroke="#181817" stroke-width="2.1" stroke-linejoin="round"/>
          <path d="M8.8 8.8l6.4 6.4M15.2 8.8l-6.4 6.4" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/>
        </g>
      </svg>`,

    vitals: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <g class="c-heart-core">
          <path d="M12 20.4S3.4 14.9 3.4 9.1c0-3 2.3-5.2 5-5.2 1.6 0 2.9.8 3.6 2 .7-1.2 2-2 3.6-2 2.7 0 5 2.2 5 5.2 0 5.8-8.6 11.3-8.6 11.3Z" fill="#B4D2F7" stroke="#181817" stroke-width="2.1" stroke-linejoin="round"/>
          <path d="M6.4 11.8h2.6l1.4-2.8 2.2 5.2 1.6-2.4h3.2" stroke="#181817" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </g>
      </svg>`,

    decline: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <g class="c-decline-core">
          <circle cx="12" cy="12" r="8.8" fill="#FBE58D" stroke="#181817" stroke-width="2.1"/>
          <path d="M8.2 12h7.6" stroke="#181817" stroke-width="2.6" stroke-linecap="round"/>
        </g>
      </svg>`,

    shield: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 2.6l7.8 3.2v5.8c0 5-3.4 8.7-7.8 10-4.4-1.3-7.8-5-7.8-10V5.8L12 2.6Z" fill="#B4D2F7" stroke="#181817" stroke-width="2.1" stroke-linejoin="round"/>
        <path class="c-check-mark" d="M8.5 12.2l2.4 2.4 4.8-5" stroke="#181817" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
        <path class="c-glint" d="M19.5 2.8v2.6M18.2 4.1h2.6" stroke="#181817" stroke-width="1.7" stroke-linecap="round"/>
      </svg>`,

    check: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8.8" fill="#B8E6D0" stroke="#181817" stroke-width="2.1"/>
        <path class="c-check-mark" d="M8.2 12.3l2.6 2.6 5.2-5.4" stroke="#181817" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`,

    streak: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path class="c-star-main" d="M12 2.8l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 16.7l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 2.8Z" fill="#FBE58D" stroke="#181817" stroke-width="2.1" stroke-linejoin="round"/>
        <circle class="c-star-dot" cx="19.6" cy="4.4" r="1.5" fill="#181817"/>
      </svg>`,

    pill: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <g class="c-pill-body">
          <rect x="4" y="8" width="16" height="8" rx="4" transform="rotate(-40 12 12)" fill="#FFFFFF" stroke="#181817" stroke-width="2.1"/>
          <path d="M12 12l4.6-3.9a4 4 0 0 0-5.1-6.1L7.3 5.5A4 4 0 0 0 7 11.2L12 12Z" fill="#F3C8DB" stroke="#181817" stroke-width="2.1" stroke-linejoin="round" transform="translate(1.2, 3.2)"/>
        </g>
      </svg>`,

    calendar: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3.2" y="5" width="17.6" height="15.8" rx="3.4" fill="#FFFFFF" stroke="#181817" stroke-width="2.1"/>
        <path d="M3.2 9.8h17.6V8.4A3.4 3.4 0 0 0 17.4 5H6.6a3.4 3.4 0 0 0-3.4 3.4v1.4Z" fill="#FBE58D" stroke="#181817" stroke-width="2.1"/>
        <path d="M8.2 3v3.4M15.8 3v3.4" stroke="#181817" stroke-width="2.2" stroke-linecap="round"/>
        <path class="c-cal-check" d="M8.8 15.1l2.2 2.1 4.4-4.2" stroke="#181817" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`,

    home: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M3.5 11.2L12 4l8.5 7.2v8.4a1.8 1.8 0 0 1-1.8 1.8H5.3a1.8 1.8 0 0 1-1.8-1.8v-8.4Z" fill="#B4D2F7" stroke="#181817" stroke-width="2.1" stroke-linejoin="round"/>
        <rect x="9.2" y="13.2" width="5.6" height="8.2" rx="1.4" fill="#FFFFFF" stroke="#181817" stroke-width="2"/>
        <path class="c-home-plus" d="M12 8.1v2.6M10.7 9.4h2.6" stroke="#181817" stroke-width="1.9" stroke-linecap="round"/>
      </svg>`,

    users: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <g class="c-user-b">
          <circle cx="16.4" cy="9.2" r="3.1" fill="#F3C8DB" stroke="#181817" stroke-width="2"/>
          <path d="M12.6 19.6c.4-2.8 2.2-4.4 4.4-4.4 2 0 3.6 1.4 4 4.4" fill="#F3C8DB" stroke="#181817" stroke-width="2" stroke-linecap="round"/>
        </g>
        <g class="c-user-a">
          <circle cx="9.2" cy="8.4" r="3.6" fill="#B4D2F7" stroke="#181817" stroke-width="2.1"/>
          <path d="M3.6 20.2c.5-3.4 2.7-5.4 5.6-5.4s5.1 2 5.6 5.4" fill="#B4D2F7" stroke="#181817" stroke-width="2.1" stroke-linecap="round"/>
        </g>
      </svg>`,

    sparkle: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path class="c-star-main" d="M12 2.4l2.4 7.2 7.2 2.4-7.2 2.4-2.4 7.2-2.4-7.2-7.2-2.4 7.2-2.4L12 2.4Z" fill="#FBE58D" stroke="#181817" stroke-width="2" stroke-linejoin="round"/>
        <circle class="c-star-dot" cx="19.5" cy="4.8" r="1.6" fill="#F3C8DB" stroke="#181817" stroke-width="1.4"/>
      </svg>`,

    chat: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4.2 5.2h15.6a1.8 1.8 0 0 1 1.8 1.8v9.4a1.8 1.8 0 0 1-1.8 1.8H9.2l-4.2 3 .8-3H4.2a1.8 1.8 0 0 1-1.8-1.8V7a1.8 1.8 0 0 1 1.8-1.8Z" fill="#F3C8DB" stroke="#181817" stroke-width="2.1" stroke-linejoin="round"/>
        <circle class="c-dot-1" cx="8.6" cy="11.7" r="1.3" fill="#181817"/>
        <circle class="c-dot-2" cx="12" cy="11.7" r="1.3" fill="#181817"/>
        <circle class="c-dot-3" cx="15.4" cy="11.7" r="1.3" fill="#181817"/>
      </svg>`,

    welcome: `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="3.4" fill="#FFFFFF" stroke="#181817" stroke-width="2.1"/>
        <path d="M3 9h18V7.4A3.4 3.4 0 0 0 17.6 4H6.4A3.4 3.4 0 0 0 3 7.4V9Z" fill="#B4D2F7" stroke="#181817" stroke-width="2.1"/>
        <circle cx="6.6" cy="6.6" r="0.9" fill="#181817"/>
        <circle cx="9.6" cy="6.6" r="0.9" fill="#181817"/>
        <path class="c-glint" d="M16.5 12.2v4.4M14.3 14.4h4.4" stroke="#181817" stroke-width="2" stroke-linecap="round"/>
        <rect x="6" y="12.2" width="5.5" height="4.4" rx="1.2" fill="#FBE58D" stroke="#181817" stroke-width="1.8"/>
      </svg>`
  };

  // Cleaner two-tone pill SVG (avoiding transform alignment offset)
  ICONS.pill = `
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <g class="c-pill-body">
        <g transform="rotate(-40 12 12)">
          <rect x="3.5" y="7.8" width="17" height="8.4" rx="4.2" fill="#FFFFFF" stroke="#181817" stroke-width="2.1"/>
          <path d="M12 7.8H7.7a4.2 4.2 0 0 0 0 8.4H12V7.8Z" fill="#F3C8DB" stroke="#181817" stroke-width="2.1" stroke-linejoin="round"/>
        </g>
      </g>
    </svg>`;

  function calmaIcon(name, size = 18, extraClass = '') {
    const svg = ICONS[name] || ICONS.sparkle;
    const cls = `c-ico c-ico--${name}${extraClass ? ' ' + extraClass : ''}`;
    return `<span class="${cls}" style="width:${size}px;height:${size}px;">${svg}</span>`;
  }

  function hydrateCalmaIcons(root = document) {
    root.querySelectorAll('[data-cicon]').forEach((el) => {
      const name = el.getAttribute('data-cicon');
      const size = Number(el.getAttribute('data-csize') || 18);
      const extra = el.getAttribute('data-cclass') || '';
      const span = document.createElement('span');
      span.innerHTML = calmaIcon(name, size, extra).trim();
      const node = span.firstElementChild;
      if (node) el.replaceWith(node);
    });
  }

  window.calmaIcon = calmaIcon;
  window.hydrateCalmaIcons = hydrateCalmaIcons;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => hydrateCalmaIcons());
  } else {
    hydrateCalmaIcons();
  }
})();
