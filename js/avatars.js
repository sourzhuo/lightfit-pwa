/**
 * 8 款统一多巴胺扁平插画风格男女卡通头像（4 男 + 4 女，可直接选做头像，同步到首页与双人看板）
 */

export const CARTOON_AVATARS = [
  // 2 款 3D 软萌黏土风默认头像（1:1 取自终版设计稿）
  {
    id: 'm3d', gender: 'male', name: '3D 眼镜男', bg: '#FDE8EE',
    img: './assets/avatars/boy3d.png',
    svg: `<img src="./assets/avatars/boy3d.png" alt="3D 眼镜男" />`
  },
  {
    id: 'f3d', gender: 'female', name: '3D 甜美妹', bg: '#FEEAD6',
    img: './assets/avatars/girl3d.png',
    svg: `<img src="./assets/avatars/girl3d.png" alt="3D 甜美妹" />`
  },
  // 4 款男生卡通头像
  {
    id: 'm1', gender: 'male', name: '运动少年', bg: '#B6DEFA',
    svg: `<svg viewBox="0 0 80 80"><rect width="80" height="80" fill="#B6DEFA"/><rect x="18" y="54" width="44" height="30" rx="16" fill="#18181B"/><circle cx="40" cy="36" r="19" fill="#FED7AA"/><path d="M21 31 C23 14 57 14 59 31 Z" fill="#18181B"/><path d="M22 29 Q40 24 58 29" fill="none" stroke="#F97316" stroke-width="5" stroke-linecap="round"/><circle cx="33" cy="37" r="2.4" fill="#18181B"/><circle cx="47" cy="37" r="2.4" fill="#18181B"/><path d="M36 44 Q40 48 44 44" fill="none" stroke="#18181B" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="28" cy="41" rx="3.2" ry="2" fill="#FB7185" opacity="0.55"/><ellipse cx="52" cy="41" rx="3.2" ry="2" fill="#FB7185" opacity="0.55"/></svg>`
  },
  {
    id: 'm2', gender: 'male', name: '元气酷哥', bg: '#BCEFD0',
    svg: `<svg viewBox="0 0 80 80"><rect width="80" height="80" fill="#BCEFD0"/><rect x="18" y="54" width="44" height="30" rx="16" fill="#3B82F6"/><circle cx="40" cy="36" r="19" fill="#FDE2C4"/><path d="M22 30 C26 12 58 14 58 32 C50 24 30 24 22 30 Z" fill="#27272A"/><rect x="26" y="31" width="12" height="8" rx="3.5" fill="#18181B"/><rect x="42" y="31" width="12" height="8" rx="3.5" fill="#18181B"/><line x1="38" y1="35" x2="42" y2="35" stroke="#18181B" stroke-width="2.4"/><path d="M35 45 Q40 48 45 44" fill="none" stroke="#18181B" stroke-width="2.2" stroke-linecap="round"/></svg>`
  },
  {
    id: 'm3', gender: 'male', name: '卷毛暖男', bg: '#FBC676',
    svg: `<svg viewBox="0 0 80 80"><rect width="80" height="80" fill="#FBC676"/><rect x="18" y="54" width="44" height="30" rx="16" fill="#6366F1"/><circle cx="40" cy="37" r="19" fill="#FED7AA"/><circle cx="28" cy="22" r="9" fill="#451A03"/><circle cx="40" cy="18" r="10" fill="#451A03"/><circle cx="52" cy="22" r="9" fill="#451A03"/><circle cx="33" cy="38" r="2.4" fill="#18181B"/><circle cx="47" cy="38" r="2.4" fill="#18181B"/><path d="M35 44 Q40 49 45 44" fill="none" stroke="#18181B" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="28" cy="42" rx="3.2" ry="2" fill="#FB7185" opacity="0.5"/></svg>`
  },
  {
    id: 'm4', gender: 'male', name: '举铁小熊', bg: '#BFB0FF',
    svg: `<svg viewBox="0 0 80 80"><rect width="80" height="80" fill="#BFB0FF"/><circle cx="23" cy="24" r="9" fill="#B45309"/><circle cx="57" cy="24" r="9" fill="#B45309"/><circle cx="23" cy="24" r="4.5" fill="#FDE68A"/><circle cx="57" cy="24" r="4.5" fill="#FDE68A"/><circle cx="40" cy="42" r="22" fill="#D97706"/><ellipse cx="40" cy="49" rx="10" ry="7.5" fill="#FEF3C7"/><circle cx="32" cy="39" r="2.6" fill="#18181B"/><circle cx="48" cy="39" r="2.6" fill="#18181B"/><circle cx="40" cy="45" r="2.8" fill="#451A03"/><path d="M36 51 Q40 54 44 51" fill="none" stroke="#451A03" stroke-width="2.2" stroke-linecap="round"/></svg>`
  },

  // 4 款女生卡通头像
  {
    id: 'f1', gender: 'female', name: '丸子头女孩', bg: '#F9C5E8',
    svg: `<svg viewBox="0 0 80 80"><rect width="80" height="80" fill="#F9C5E8"/><circle cx="21" cy="26" r="10" fill="#18181B"/><circle cx="59" cy="26" r="10" fill="#18181B"/><rect x="18" y="54" width="44" height="30" rx="16" fill="#8B5CF6"/><circle cx="40" cy="37" r="19" fill="#FDE8D7"/><path d="M21 33 C24 16 56 16 59 33 C51 26 29 26 21 33 Z" fill="#18181B"/><circle cx="33" cy="38" r="2.4" fill="#18181B"/><circle cx="47" cy="38" r="2.4" fill="#18181B"/><ellipse cx="27" cy="42" rx="3.6" ry="2.2" fill="#FB7185" opacity="0.65"/><ellipse cx="53" cy="42" rx="3.6" ry="2.2" fill="#FB7185" opacity="0.65"/><path d="M36 45 Q40 49 44 45" fill="none" stroke="#18181B" stroke-width="2.2" stroke-linecap="round"/></svg>`
  },
  {
    id: 'f2', gender: 'female', name: '游泳元气妹', bg: '#B6DEFA',
    svg: `<svg viewBox="0 0 80 80"><rect width="80" height="80" fill="#B6DEFA"/><rect x="18" y="54" width="44" height="30" rx="16" fill="#0EA5E9"/><circle cx="40" cy="37" r="19" fill="#FDE8D7"/><path d="M21 34 C22 14 58 14 59 34 Z" fill="#EC4899"/><rect x="25" y="23" width="13" height="9" rx="4.5" fill="#E0F2FE" stroke="#18181B" stroke-width="2"/><rect x="42" y="23" width="13" height="9" rx="4.5" fill="#E0F2FE" stroke="#18181B" stroke-width="2"/><circle cx="33" cy="40" r="2.4" fill="#18181B"/><circle cx="47" cy="40" r="2.4" fill="#18181B"/><ellipse cx="27" cy="44" rx="3.4" ry="2" fill="#FB7185" opacity="0.6"/><ellipse cx="53" cy="44" rx="3.4" ry="2" fill="#FB7185" opacity="0.6"/><path d="M36 46 Q40 50 44 46" fill="none" stroke="#18181B" stroke-width="2.2" stroke-linecap="round"/></svg>`
  },
  {
    id: 'f3', gender: 'female', name: '甜美长发', bg: '#FDE68A',
    svg: `<svg viewBox="0 0 80 80"><rect width="80" height="80" fill="#FDE68A"/><path d="M18 36 C18 16 62 16 62 36 L64 68 H16 Z" fill="#451A03"/><rect x="20" y="55" width="40" height="28" rx="15" fill="#F472B6"/><circle cx="40" cy="38" r="18" fill="#FDE8D7"/><path d="M22 33 C28 22 52 22 58 33 C49 28 31 28 22 33 Z" fill="#451A03"/><circle cx="33" cy="39" r="2.4" fill="#18181B"/><circle cx="47" cy="39" r="2.4" fill="#18181B"/><ellipse cx="28" cy="43" rx="3.4" ry="2" fill="#FB7185" opacity="0.65"/><ellipse cx="52" cy="43" rx="3.4" ry="2" fill="#FB7185" opacity="0.65"/><path d="M36 46 Q40 49 44 46" fill="none" stroke="#18181B" stroke-width="2.2" stroke-linecap="round"/></svg>`
  },
  {
    id: 'f4', gender: 'female', name: '元气小兔', bg: '#BCEFD0',
    svg: `<svg viewBox="0 0 80 80"><rect width="80" height="80" fill="#BCEFD0"/><ellipse cx="30" cy="20" rx="7" ry="17" fill="#FFFFFF"/><ellipse cx="50" cy="20" rx="7" ry="17" fill="#FFFFFF"/><ellipse cx="30" cy="21" rx="3.5" ry="11" fill="#FBCFE8"/><ellipse cx="50" cy="21" rx="3.5" ry="11" fill="#FBCFE8"/><circle cx="40" cy="46" r="21" fill="#FFFFFF"/><circle cx="32" cy="44" r="2.6" fill="#18181B"/><circle cx="48" cy="44" r="2.6" fill="#18181B"/><ellipse cx="26" cy="48" rx="3.8" ry="2.2" fill="#FDA4AF" opacity="0.75"/><ellipse cx="54" cy="48" rx="3.8" ry="2.2" fill="#FDA4AF" opacity="0.75"/><path d="M36 51 Q40 55 44 51" fill="none" stroke="#18181B" stroke-width="2.2" stroke-linecap="round"/></svg>`
  }
];

export const AVATAR_MAP = Object.fromEntries(CARTOON_AVATARS.map((a) => [a.id, a]));

export function renderAvatarContent(profile, fallbackRole = 'husband') {
  if (profile?.avatar && profile.avatar.startsWith('data:image')) {
    return `<img src="${profile.avatar}" alt="" />`;
  }
  const id = profile?.avatarId || (fallbackRole === 'wife' ? 'f3d' : 'm3d');
  const found = AVATAR_MAP[id] || CARTOON_AVATARS[0];
  return found.svg;
}
