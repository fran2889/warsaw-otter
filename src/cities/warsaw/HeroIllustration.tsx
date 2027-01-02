/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { ReactNode } from 'react';

/**
 * Hand-drawn vector scene: the Palace of Culture on the horizon, the rebuilt Royal Castle,
 * Old Town burgher houses and an otter bobbing in the Vistula. Vector = crisp offline at any size.
 */
export function HeroIllustration({ label }: { label: string }): ReactNode {
    return (
        <svg viewBox="0 0 600 480" role="img" aria-label={label}>
            <defs>
                <clipPath id="hero-art-clip">
                    <rect width="600" height="480" rx="28" />
                </clipPath>
            </defs>

            <g clipPath="url(#hero-art-clip)">
                {/* sky */}
                <rect width="600" height="480" fill="#F0E3CC" />
                <circle cx="456" cy="112" r="96" fill="none" stroke="#E7AD49" strokeWidth="2" opacity="0.55" />
                <circle cx="456" cy="112" r="78" fill="#E7AD49" />

                {/* birds */}
                <g fill="none" stroke="#1C2C33" strokeWidth="2.4" strokeLinecap="round" opacity="0.75">
                    <path d="M252 92 q8 -8 15 0 q7 -8 15 0" />
                    <path d="M292 68 q6 -6 11 0 q5 -6 11 0" />
                    <path d="M522 196 q6 -6 11 0 q5 -6 11 0" />
                </g>

                {/* palace of culture silhouette */}
                <g fill="#315763">
                    <rect x="64" y="306" width="128" height="44" />
                    <rect x="82" y="270" width="94" height="40" />
                    <rect x="98" y="232" width="62" height="42" />
                    <rect x="114" y="190" width="30" height="48" />
                    <rect x="124" y="140" width="10" height="52" />
                    <rect x="128" y="96" width="2.5" height="46" />
                    <circle cx="129.25" cy="94" r="4.5" />
                    <rect x="46" y="344" width="164" height="8" />
                </g>
                <g fill="#F0E3CC" opacity="0.35">
                    <rect x="94" y="284" width="4" height="18" />
                    <rect x="108" y="284" width="4" height="18" />
                    <rect x="122" y="284" width="4" height="18" />
                    <rect x="136" y="284" width="4" height="18" />
                    <rect x="150" y="284" width="4" height="18" />
                    <rect x="164" y="284" width="4" height="18" />
                    <rect x="112" y="244" width="4" height="18" />
                    <rect x="124" y="244" width="4" height="18" />
                    <rect x="136" y="244" width="4" height="18" />
                    <rect x="148" y="244" width="4" height="18" />
                    <rect x="128" y="202" width="2.5" height="24" />
                </g>

                {/* royal castle */}
                <g>
                    {/* tower roof + spire */}
                    <path d="M294 134 L336 70 L378 134 Z" fill="#35616F" />
                    <path d="M294 134 H378" stroke="#1C2C33" strokeWidth="2.5" opacity="0.6" />
                    <line x1="336" y1="38" x2="336" y2="72" stroke="#1C2C33" strokeWidth="3" strokeLinecap="round" />
                    <circle cx="336" cy="36" r="5.5" fill="#E7AD49" stroke="#1C2C33" strokeWidth="2" />

                    {/* main brick body + crenellations */}
                    <rect x="236" y="234" width="200" height="116" fill="#B5482E" />
                    <g fill="#B5482E">
                        <rect x="240" y="224" width="18" height="12" />
                        <rect x="268" y="224" width="18" height="12" />
                        <rect x="240" y="224" width="18" height="12" />
                        <rect x="382" y="224" width="18" height="12" />
                        <rect x="410" y="224" width="18" height="12" />
                    </g>
                    {/* tower */}
                    <rect x="304" y="130" width="64" height="220" fill="#B5482E" />
                    <rect x="300" y="128" width="72" height="8" fill="#8E3521" />

                    {/* clock */}
                    <circle cx="336" cy="178" r="21" fill="#F4E6CF" stroke="#1C2C33" strokeWidth="3" />
                    <path
                        d="M336 178 V164 M336 178 L347 183"
                        fill="none"
                        stroke="#1C2C33"
                        strokeWidth="3"
                        strokeLinecap="round"
                    />

                    {/* tower windows */}
                    <rect x="319" y="216" width="13" height="28" rx="6.5" fill="#1C2C33" />
                    <rect x="340" y="216" width="13" height="28" rx="6.5" fill="#1C2C33" />
                    <rect x="319" y="258" width="34" height="8" rx="2" fill="#E7AD49" opacity="0.85" />

                    {/* facade windows: left wing */}
                    <g fill="#1C2C33">
                        <rect x="250" y="262" width="15" height="34" rx="7.5" />
                        <rect x="269" y="262" width="15" height="34" rx="7.5" />
                    </g>
                    <g fill="#F4E6CF" opacity="0.85">
                        <rect x="257" y="264" width="2" height="32" />
                        <rect x="276" y="264" width="2" height="32" />
                    </g>
                    {/* facade windows: right wing */}
                    <g fill="#1C2C33">
                        <rect x="378" y="262" width="15" height="34" rx="7.5" />
                        <rect x="397" y="262" width="15" height="34" rx="7.5" />
                        <rect x="416" y="262" width="12" height="34" rx="6" />
                    </g>
                    <g fill="#F4E6CF" opacity="0.85">
                        <rect x="385" y="264" width="2" height="32" />
                        <rect x="404" y="264" width="2" height="32" />
                    </g>
                    {/* string course + gate */}
                    <rect x="236" y="312" width="200" height="5" fill="#F4E6CF" opacity="0.6" />
                    <path d="M321 350 V320 A15 15 0 0 1 351 320 V350 Z" fill="#1C2C33" />
                    <path d="M336 305 v10 M329 310 h14" stroke="#F4E6CF" strokeWidth="3" strokeLinecap="round" />
                </g>

                {/* burgher houses on the right */}
                <g>
                    {/* roofs */}
                    <path d="M438 278 L464 234 L490 278 Z" fill="#8E3521" />
                    <path d="M476 268 L503 220 L530 268 Z" fill="#B5482E" />
                    <path d="M518 284 L546 242 L574 284 Z" fill="#35616F" />
                    {/* facades */}
                    <rect x="446" y="274" width="38" height="76" fill="#D9A441" />
                    <rect x="484" y="266" width="40" height="84" fill="#7D9B82" />
                    <rect x="524" y="280" width="44" height="70" fill="#E9D8B8" />
                    {/* windows */}
                    <g fill="#1C2C33" opacity="0.85">
                        <rect x="454" y="288" width="7" height="12" rx="1.5" />
                        <rect x="467" y="288" width="7" height="12" rx="1.5" />
                        <rect x="454" y="314" width="7" height="12" rx="1.5" />
                        <rect x="467" y="314" width="7" height="12" rx="1.5" />
                        <rect x="492" y="280" width="7" height="12" rx="1.5" />
                        <rect x="506" y="280" width="7" height="12" rx="1.5" />
                        <rect x="492" y="306" width="7" height="12" rx="1.5" />
                        <rect x="506" y="306" width="7" height="12" rx="1.5" />
                        <rect x="492" y="330" width="9" height="20" rx="4.5" />
                        <rect x="533" y="294" width="7" height="12" rx="1.5" />
                        <rect x="547" y="294" width="7" height="12" rx="1.5" />
                        <rect x="533" y="318" width="7" height="12" rx="1.5" />
                        <rect x="547" y="318" width="7" height="12" rx="1.5" />
                    </g>
                </g>

                {/* sigismund column */}
                <g stroke="#1C2C33" strokeLinecap="round">
                    <rect x="184" y="344" width="44" height="9" fill="#1C2C33" stroke="none" />
                    <rect x="193" y="336" width="26" height="9" fill="#1C2C33" stroke="none" />
                    <rect x="202" y="232" width="8" height="105" fill="#1C2C33" stroke="none" />
                    <circle cx="206" cy="196" r="7.5" fill="#1C2C33" stroke="none" />
                    <path d="M206 205 v27 M195 214 l22 -6 M208 207 l13 -14" fill="none" strokeWidth="6" />
                    <path d="M206 180 v-9 M198 194 h16" fill="none" strokeWidth="4" />
                </g>

                {/* quay */}
                <rect x="0" y="350" width="600" height="15" fill="#E8D8BC" />
                <rect x="0" y="363" width="600" height="4" fill="#C9B48F" />

                {/* vistula */}
                <rect x="0" y="367" width="600" height="113" fill="#3F7383" />
                <g fill="none" strokeLinecap="round">
                    <path d="M20 394 q14 -9 28 0" stroke="#6FA0AB" strokeWidth="5" opacity="0.65" />
                    <path d="M250 390 h64" stroke="#2F5D6B" strokeWidth="6" opacity="0.8" />
                    <path d="M330 410 h44" stroke="#6FA0AB" strokeWidth="5" opacity="0.55" />
                    <path d="M510 434 q16 -10 32 0" stroke="#2F5D6B" strokeWidth="6" opacity="0.8" />
                    <path d="M396 450 h52" stroke="#6FA0AB" strokeWidth="5" opacity="0.45" />
                    <path d="M60 450 q18 -12 36 0" stroke="#6FA0AB" strokeWidth="5" opacity="0.45" />
                </g>
                {/* sun reflection */}
                <g fill="none" stroke="#E7AD49" strokeWidth="6" strokeLinecap="round" opacity="0.7">
                    <path d="M430 384 h38" />
                    <path d="M420 400 h58" />
                    <path d="M436 416 h26" />
                </g>

                {/* otter bobbing in the river */}
                <g>
                    <circle cx="102" cy="426" r="12" fill="#E7D2B2" />
                    <circle cx="154" cy="426" r="12" fill="#E7D2B2" />
                    <circle cx="102" cy="426" r="5.5" fill="#8E3521" />
                    <circle cx="154" cy="426" r="5.5" fill="#8E3521" />
                    <ellipse cx="128" cy="442" rx="38" ry="31" fill="#F4E6CF" />
                    <ellipse cx="128" cy="451" rx="25" ry="17" fill="#FCF5E8" />
                    <circle cx="115" cy="438" r="4.8" fill="#1B2D35" />
                    <circle cx="141" cy="438" r="4.8" fill="#1B2D35" />
                    <circle cx="116.5" cy="436.5" r="1.5" fill="#FFF9EE" />
                    <circle cx="142.5" cy="436.5" r="1.5" fill="#FFF9EE" />
                    <path d="M120 449 Q128 443 136 449 Q135 456 128 457 Q121 456 120 449Z" fill="#1B2D35" />
                    <path
                        d="M128 457 v5 M128 462 q-6 6 -13 2 M128 462 q6 6 13 2"
                        fill="none"
                        stroke="#1B2D35"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                    />
                    <path
                        d="M104 452 l-20 -4 M105 459 l-19 4 M152 452 l20 -4 M151 459 l19 4"
                        fill="none"
                        stroke="#1B2D35"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        opacity="0.7"
                    />
                </g>
                {/* foreground wave covering the otter's chin */}
                <path
                    d="M0 466 C 30 450 66 478 104 466 C 134 456 154 470 180 466 C 214 460 250 476 290 468 C 330 460 370 476 420 466 C 462 458 500 474 548 466 C 566 463 584 460 600 464 L600 480 L0 480 Z"
                    fill="#3F7383"
                />
                <path
                    d="M0 466 C 30 450 66 478 104 466 C 134 456 154 470 180 466 C 214 460 250 476 290 468 C 330 460 370 476 420 466 C 462 458 500 474 548 466 C 566 463 584 460 600 464"
                    fill="none"
                    stroke="#7BAAB4"
                    strokeWidth="4"
                    strokeLinecap="round"
                    opacity="0.7"
                />
            </g>

            <rect
                x="1"
                y="1"
                width="598"
                height="478"
                rx="27"
                fill="none"
                stroke="#1C2C33"
                strokeOpacity="0.22"
                strokeWidth="2"
            />
        </svg>
    );
}
