// Inline SVG artwork. Branch origins use the 240 × 330 viewBox coordinates.
// Animate .plant-branch with small rotations; .plant-trunk stays anchored at (120, 325).

export const ginkgoSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 330" fill="none" role="img" aria-label="金黄扇形叶的银杏树">
  <defs>
    <g id="nr-ginkgo-fan">
      <path d="M0 1C-4-6-12-10-18-17C-23-23-23-28-20-32C-17-36-12-38-7-37L-3-36L0-26L3-36C8-39 14-37 18-34C23-31 24-26 21-21C17-14 6-8 0 1Z" fill="currentColor"/>
      <path d="M0 1L-13-28M0 1L-7-30M0 1L7-30M0 1L14-26" stroke="#a38436" stroke-width=".65" opacity=".42"/>
      <path d="M0 1L0 6" stroke="#a38436" stroke-width="1" stroke-linecap="round"/>
    </g>
  </defs>

  <path class="plant-trunk" d="M116 325C119 302 114 281 116 257C118 237 121 214 119 194L121 172L123 194C125 217 122 239 121 258C120 281 124 302 124 325Z" fill="#9c8657"/>
  <path class="plant-trunk" d="M120 325C121 298 117 277 120 254" stroke="#b9a06b" stroke-width="1.4" stroke-linecap="round"/>

  <g class="plant-branch branch-1" style="transform-box:view-box;transform-origin:120px 242px">
    <g stroke="#9c8657" stroke-linecap="round" stroke-linejoin="round">
      <path d="M120 242C101 226 89 206 79 185C67 163 59 137 57 111" stroke-width="2.8"/>
      <path d="M95 215L69 207L45 188M80 186L57 174L37 149M69 163L82 142L81 120M59 139L36 119M57 114L66 91" stroke-width="1.5"/>
    </g>
    <g color="#d5ae42">
      <use href="#nr-ginkgo-fan" transform="translate(45 189) rotate(-55) scale(.72)"/>
      <use href="#nr-ginkgo-fan" transform="translate(58 177) rotate(-22) scale(.74)"/>
      <use href="#nr-ginkgo-fan" transform="translate(37 151) rotate(-48) scale(.82)"/>
      <use href="#nr-ginkgo-fan" transform="translate(57 132) rotate(18) scale(.79)"/>
      <use href="#nr-ginkgo-fan" transform="translate(66 94) rotate(22) scale(.76)"/>
    </g>
    <g color="#ebca63">
      <use href="#nr-ginkgo-fan" transform="translate(69 207) rotate(-25) scale(.65)"/>
      <use href="#nr-ginkgo-fan" transform="translate(81 167) rotate(48) scale(.74)"/>
      <use href="#nr-ginkgo-fan" transform="translate(81 123) rotate(22) scale(.8)"/>
      <use href="#nr-ginkgo-fan" transform="translate(37 122) rotate(-34) scale(.71)"/>
      <use href="#nr-ginkgo-fan" transform="translate(56 109) rotate(-24) scale(.79)"/>
    </g>
  </g>

  <g class="plant-branch branch-2" style="transform-box:view-box;transform-origin:121px 220px">
    <g stroke="#9c8657" stroke-linecap="round" stroke-linejoin="round">
      <path d="M121 220C142 202 157 181 167 156C176 134 177 113 180 92" stroke-width="2.6"/>
      <path d="M143 200L171 194L194 175M158 177L184 160L201 136M171 144L155 123L151 102M179 112L201 96M180 95L174 73" stroke-width="1.5"/>
    </g>
    <g color="#d5ae42">
      <use href="#nr-ginkgo-fan" transform="translate(174 194) rotate(54) scale(.7)"/>
      <use href="#nr-ginkgo-fan" transform="translate(197 173) rotate(57) scale(.69)"/>
      <use href="#nr-ginkgo-fan" transform="translate(183 161) rotate(26) scale(.79)"/>
      <use href="#nr-ginkgo-fan" transform="translate(151 105) rotate(-31) scale(.77)"/>
      <use href="#nr-ginkgo-fan" transform="translate(181 99) rotate(16) scale(.81)"/>
    </g>
    <g color="#edcc65">
      <use href="#nr-ginkgo-fan" transform="translate(150 192) rotate(-14) scale(.62)"/>
      <use href="#nr-ginkgo-fan" transform="translate(168 148) rotate(-20) scale(.78)"/>
      <use href="#nr-ginkgo-fan" transform="translate(202 137) rotate(42) scale(.77)"/>
      <use href="#nr-ginkgo-fan" transform="translate(200 99) rotate(44) scale(.7)"/>
      <use href="#nr-ginkgo-fan" transform="translate(174 75) rotate(-10) scale(.73)"/>
    </g>
  </g>

  <g class="plant-branch branch-3" style="transform-box:view-box;transform-origin:121px 193px">
    <g stroke="#9c8657" stroke-linecap="round" stroke-linejoin="round">
      <path d="M121 193C119 168 111 150 113 128C116 103 119 80 117 55" stroke-width="2.4"/>
      <path d="M115 154L96 138L96 111M115 131L135 112L142 91M117 100L100 83L91 64M118 79L132 63L132 45" stroke-width="1.4"/>
    </g>
    <g color="#d6b14b">
      <use href="#nr-ginkgo-fan" transform="translate(98 139) rotate(-28) scale(.7)"/>
      <use href="#nr-ginkgo-fan" transform="translate(135 116) rotate(37) scale(.74)"/>
      <use href="#nr-ginkgo-fan" transform="translate(100 85) rotate(-30) scale(.73)"/>
      <use href="#nr-ginkgo-fan" transform="translate(132 64) rotate(29) scale(.8)"/>
    </g>
    <g color="#efd171">
      <use href="#nr-ginkgo-fan" transform="translate(119 170) rotate(10) scale(.7)"/>
      <use href="#nr-ginkgo-fan" transform="translate(96 113) rotate(-24) scale(.75)"/>
      <use href="#nr-ginkgo-fan" transform="translate(142 95) rotate(26) scale(.73)"/>
      <use href="#nr-ginkgo-fan" transform="translate(117 94) rotate(5) scale(.77)"/>
      <use href="#nr-ginkgo-fan" transform="translate(92 68) rotate(-25) scale(.7)"/>
      <use href="#nr-ginkgo-fan" transform="translate(118 57) rotate(-11) scale(.8)"/>
      <use href="#nr-ginkgo-fan" transform="translate(133 47) rotate(17) scale(.65)"/>
    </g>
  </g>
</svg>`;

export const kapokSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 330" fill="none" role="img" aria-label="珊瑚橙小花与浅绿叶的木棉树">
  <defs>
    <path id="nr-kapok-petal" d="M0 1C-4-1-7-5-6-9C-5-13 1-14 4-11C8-8 6-3 0 1Z"/>
    <g id="nr-kapok-flower">
      <g fill="currentColor">
        <use href="#nr-kapok-petal"/>
        <use href="#nr-kapok-petal" transform="rotate(72)"/>
        <use href="#nr-kapok-petal" transform="rotate(144)"/>
        <use href="#nr-kapok-petal" transform="rotate(216)"/>
        <use href="#nr-kapok-petal" transform="rotate(288)"/>
      </g>
      <circle r="3.1" fill="#ecc868"/>
      <path d="M0-2V2M-1.8-.6L1.8.6M-1.1 1.6L1.1-1.6" stroke="#b58a45" stroke-width=".7" stroke-linecap="round"/>
    </g>
    <g id="nr-kapok-leaf">
      <path d="M0 0C-4-8-4-18 0-26C6-20 8-9 0 0Z" fill="currentColor"/>
      <path d="M0-2L1-20" stroke="#82917a" stroke-width=".65" opacity=".6"/>
    </g>
  </defs>

  <path class="plant-trunk" d="M116 325C118 296 116 274 118 251C120 226 120 203 119 182L122 144L125 181C125 208 123 230 123 251C122 277 125 302 124 325Z" fill="#a18a72"/>
  <path class="plant-trunk" d="M120 324C121 298 119 274 121 251" stroke="#bca58a" stroke-width="1.4" stroke-linecap="round"/>

  <g class="plant-branch branch-1" style="transform-box:view-box;transform-origin:121px 234px">
    <g stroke="#a18a72" stroke-linecap="round" stroke-linejoin="round">
      <path d="M121 234C105 218 93 201 82 180L65 151L49 115" stroke-width="2.6"/>
      <path d="M85 186L60 177L40 157M66 154L78 133L78 108M52 123L33 111L26 94M98 210L76 205L63 192" stroke-width="1.4"/>
      <path d="M49 117L53 97M40 157L28 153M77 133L91 125M60 177L57 161" stroke-width=".95"/>
    </g>
    <g color="#bcc6a9">
      <use href="#nr-kapok-leaf" transform="translate(64 152) rotate(-65) scale(.82)"/>
      <use href="#nr-kapok-leaf" transform="translate(65 153) rotate(24) scale(.68)"/>
      <use href="#nr-kapok-leaf" transform="translate(85 185) rotate(53) scale(.74)"/>
      <use href="#nr-kapok-leaf" transform="translate(34 111) rotate(-54) scale(.61)"/>
      <use href="#nr-kapok-leaf" transform="translate(77 133) rotate(-18) scale(.69)"/>
    </g>
    <g color="#df785e">
      <use href="#nr-kapok-flower" transform="translate(26 94) rotate(-11) scale(.73)"/>
      <use href="#nr-kapok-flower" transform="translate(50 112) rotate(15) scale(.8)"/>
      <use href="#nr-kapok-flower" transform="translate(78 107) rotate(-8) scale(.82)"/>
      <use href="#nr-kapok-flower" transform="translate(39 157) rotate(27) scale(.76)"/>
      <use href="#nr-kapok-flower" transform="translate(63 192) rotate(-6) scale(.72)"/>
    </g>
    <g color="#e9937a">
      <use href="#nr-kapok-flower" transform="translate(53 97) rotate(37) scale(.59)"/>
      <use href="#nr-kapok-flower" transform="translate(91 125) rotate(25) scale(.6)"/>
      <use href="#nr-kapok-flower" transform="translate(28 153) rotate(-12) scale(.53)"/>
      <use href="#nr-kapok-flower" transform="translate(57 161) rotate(8) scale(.62)"/>
    </g>
  </g>

  <g class="plant-branch branch-2" style="transform-box:view-box;transform-origin:122px 210px">
    <g stroke="#a18a72" stroke-linecap="round" stroke-linejoin="round">
      <path d="M122 210C141 191 151 170 163 149L180 118L185 82" stroke-width="2.5"/>
      <path d="M151 171L176 164L202 144M180 119L201 107L214 87M166 143L151 124L151 105M185 86L176 67" stroke-width="1.4"/>
      <path d="M202 144L214 143M201 108L204 94M176 163L181 146M151 123L140 119" stroke-width=".95"/>
    </g>
    <g color="#b6c2a6">
      <use href="#nr-kapok-leaf" transform="translate(165 146) rotate(61) scale(.82)"/>
      <use href="#nr-kapok-leaf" transform="translate(165 145) rotate(-20) scale(.65)"/>
      <use href="#nr-kapok-leaf" transform="translate(185 86) rotate(39) scale(.76)"/>
      <use href="#nr-kapok-leaf" transform="translate(199 110) rotate(75) scale(.69)"/>
      <use href="#nr-kapok-leaf" transform="translate(150 125) rotate(-42) scale(.62)"/>
    </g>
    <g color="#df785e">
      <use href="#nr-kapok-flower" transform="translate(176 67) rotate(14) scale(.76)"/>
      <use href="#nr-kapok-flower" transform="translate(185 84) rotate(-16) scale(.81)"/>
      <use href="#nr-kapok-flower" transform="translate(214 87) rotate(8) scale(.76)"/>
      <use href="#nr-kapok-flower" transform="translate(151 104) rotate(24) scale(.77)"/>
      <use href="#nr-kapok-flower" transform="translate(202 145) rotate(-4) scale(.83)"/>
    </g>
    <g color="#e9937a">
      <use href="#nr-kapok-flower" transform="translate(204 94) rotate(31) scale(.55)"/>
      <use href="#nr-kapok-flower" transform="translate(181 146) rotate(-15) scale(.66)"/>
      <use href="#nr-kapok-flower" transform="translate(141 119) rotate(18) scale(.52)"/>
      <use href="#nr-kapok-flower" transform="translate(215 143) rotate(30) scale(.54)"/>
    </g>
  </g>

  <g class="plant-branch branch-3" style="transform-box:view-box;transform-origin:122px 177px">
    <g stroke="#a18a72" stroke-linecap="round" stroke-linejoin="round">
      <path d="M122 177C118 152 116 130 120 109C123 91 116 70 121 40" stroke-width="2.2"/>
      <path d="M120 112L101 92L92 66L83 51M119 90L138 74L150 54M118 70L109 51L110 30" stroke-width="1.3"/>
      <path d="M138 74L147 77M100 92L85 86M121 41L132 27" stroke-width=".9"/>
    </g>
    <g color="#c1caaf">
      <use href="#nr-kapok-leaf" transform="translate(101 92) rotate(-55) scale(.74)"/>
      <use href="#nr-kapok-leaf" transform="translate(101 92) rotate(15) scale(.66)"/>
      <use href="#nr-kapok-leaf" transform="translate(137 75) rotate(46) scale(.69)"/>
      <use href="#nr-kapok-leaf" transform="translate(119 68) rotate(-26) scale(.72)"/>
    </g>
    <g color="#df785e">
      <use href="#nr-kapok-flower" transform="translate(83 51) rotate(-13) scale(.74)"/>
      <use href="#nr-kapok-flower" transform="translate(110 30) rotate(22) scale(.73)"/>
      <use href="#nr-kapok-flower" transform="translate(121 42) rotate(-9) scale(.8)"/>
      <use href="#nr-kapok-flower" transform="translate(150 54) rotate(16) scale(.75)"/>
    </g>
    <g color="#e9937a">
      <use href="#nr-kapok-flower" transform="translate(133 27) rotate(26) scale(.56)"/>
      <use href="#nr-kapok-flower" transform="translate(147 78) rotate(35) scale(.56)"/>
      <use href="#nr-kapok-flower" transform="translate(85 86) rotate(-20) scale(.58)"/>
    </g>
  </g>
</svg>`;
