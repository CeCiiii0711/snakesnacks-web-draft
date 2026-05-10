

    (function(){
      const links = document.querySelectorAll('.tabbar__link');
      const mainEl = document.getElementById('main');
      const defaultHTML = mainEl.innerHTML; // fallback content if partials missing

      // Map hash routes to partial files. Place your partials under /pages
      const routes = {
        '#home': 'pages/home.html',
        '#explore': 'pages/explore.html',
        "#productdetail":"pages/productdetail.html",
        "#search":"pages/search.html",



        '#snacklab': 'pages/snacklab.html',
        '#account': 'pages/account-guest.html',
        '#login': 'pages/account-login.html',
        '#signup': 'pages/account-signup.html',

        '#checkout': 'pages/checkout.html',


        '#registered': 'pages/account.html',
        '#onboard': 'pages/account-onboard.html',
        '#orderstatus': 'pages/account-orderstatus.html',
        '#buyagain': 'pages/account-buyagain.html',
        '#addressbook': 'pages/account-addressbook.html',
        '#editaddress': 'pages/account-editaddress.html',
        '#editprofile': 'pages/account-editprofile.html',
        '#forget': 'pages/account-forget.html',
        '#newpass': 'pages/account-newpass.html',
        '#orderdetail': 'pages/account-orderdetail.html',




        '#coupon': 'pages/coupon.html',

        


        
        



      };



      const cache = new Map();

      function setActiveTabFromHash(){

 const raw  = window.location.hash || '#home';
 // 把子路由映射回所属主Tab（login/signup 都归属 account）
  const mapToTab = (h) => {
    if (h === '#login' || h === '#signup' || h === '#account-registered') return '#account';
    return h;
  };
  const hash = mapToTab(raw);

  links.forEach(a => {
    const isActive = a.getAttribute('href') === hash;
    a.classList.toggle('tabbar__link--active', isActive);
    a.toggleAttribute('aria-current', isActive);
    a.setAttribute('aria-selected', String(isActive));
  });
}
        



      async function loadPageFromHash(){
        const hash = window.location.hash || '#home';
        const path = routes[hash];
        if(!path){
          mainEl.innerHTML = defaultHTML;
          return;
        }
        try{
          let html;
          if(cache.has(path)){
            html = cache.get(path);
          }else{
            const res = await fetch(path, { cache: 'no-store' });
            if(!res.ok) throw new Error(res.status + ' ' + res.statusText);
            html = await res.text();
            cache.set(path, html);
          }
          
          mainEl.innerHTML = html;
document.dispatchEvent(new CustomEvent('page:ready', { detail: { hash } })); // ← 新增
window.scrollTo({ top: 0, behavior: 'auto' });


        }catch(err){
          console.error('Could not load', path, err);
          mainEl.innerHTML = defaultHTML; // graceful fallback
        }
      }

      // Click handler: update hash (router will handle content)
      links.forEach(a => a.addEventListener('click', function(e){
        e.preventDefault();
        const href = this.getAttribute('href');
        if(href) window.location.hash = href;
      }));

      // Initial load
      if(!window.location.hash) window.location.hash = '#home';
      setActiveTabFromHash();
      loadPageFromHash();

      // Respond to hash changes
      window.addEventListener('hashchange', () => {
        setActiveTabFromHash();
        loadPageFromHash();
      });
    })();


    // === Qty control (global delegate) ===
(function(){
  function setState(el, state, count){
    el.dataset.state = state;
    el.dataset.qty   = String(count);
    const num = el.querySelector('.qty__num');
    if(num) num.textContent = count;
  }

  function syncCart(sku, qty){
    // 对接后端时再实现幂等接口：POST /api/cart/lines { sku, qty }
  }
  function announceChange(el, sku, qty, delta){
    document.dispatchEvent(new CustomEvent('cart:change', { detail:{ sku, qty, delta, source:'product-card', el }}));
  }

  // 点击控件内部
  document.addEventListener('click', function(e){
    const wrap = e.target.closest('.qty');
    if(!wrap) return;

    const plus = e.target.closest('.qty__plus');
    const bin  = e.target.closest('.qty__bin');
    const sku  = wrap.closest('.product')?.dataset.sku || '';
    let count  = Number(wrap.dataset.qty) || 0;
    let state  = wrap.dataset.state || 'idle';

    // + 号
    if(plus){
      count = (state === 'idle') ? 1 : count + 1;
      state = 'active';
      setState(wrap, state, count);
      announceChange(wrap, sku, count, +1);
      syncCart(sku, count);
      return;
    }
    // 垃圾桶
    if(bin){
      count = Math.max(0, count - 1);
      state = (count === 0) ? 'idle' : 'active';
      setState(wrap, state, count);
      announceChange(wrap, sku, count, -1);
      syncCart(sku, count);
      return;
    }

    // 点圆形本体：根据当前状态切换
    if(state === 'idle'){
      setState(wrap, 'active', 1);                 // idle -> active(1)
      announceChange(wrap, sku, 1, +1);
      syncCart(sku, 1);
      return;
    }
    if(state === 'compact'){
      setState(wrap, 'active', count);             // compact -> active(保持数量)
      return;
    }
    // state === 'active' 点空白不处理（由 pointerdown 外部收起）
  });

  // 点击控件外部：收起
  document.addEventListener('pointerdown', function(e){
    document.querySelectorAll('.qty[data-state="active"]').forEach(wrap=>{
      if(!wrap.contains(e.target)){
        const c = Number(wrap.dataset.qty) || 0;
        setState(wrap, c>0 ? 'compact' : 'idle', c);
      }
    });
  });
})();

// === Cart open / close + remove + totals ===
(function(){
  const cart = document.querySelector('.cart');
  const panel = cart.querySelector('.cart__panel');

  // 打开
  document.addEventListener('click', (e)=>{
    const btn = e.target.closest('[data-open-cart]');
    if(!btn) return;
    e.preventDefault();
    cart.classList.add('is-open');
    document.body.classList.add('cart-open');
  });

  // 关闭（X 或点击背景）
  document.addEventListener('click', (e)=>{
    const close = e.target.closest('[data-close-cart]');
    if(!close) return;
    cart.classList.remove('is-open');
    document.body.classList.remove('cart-open');
  });

  // 点击 panel 以外也关闭
  cart.addEventListener('pointerdown', (e)=>{
    if(!panel.contains(e.target)){
      cart.classList.remove('is-open');
      document.body.classList.remove('cart-open');
    }
  });

  // Remove 按钮：移除该行并更新金额
  document.addEventListener('click', (e)=>{
    const rm = e.target.closest('.line__remove');
    if(!rm) return;
    const line = rm.closest('.cart-line');
    if(line) line.remove();
    updateTotals();
  });

  // 初次计算一次
  updateTotals();

  function updateTotals(){
    const lines = cart.querySelectorAll('.cart-line');
    let itemsSum = 0;
    lines.forEach(line=>{
      const price = Number(line.dataset.price || 0);
      const qtyEl = line.querySelector('.qty');
      const qty   = Number(qtyEl?.dataset.qty || 1);
      itemsSum += price * qty;
    });
    const tax = itemsSum * 0.0; // 原型先 0；将来改成你的计算
    setText('.sum__items', `$${itemsSum.toFixed(2)}`);
    setText('.sum__tax',   `$${tax.toFixed(2)}`);
    setText('.sum__total', `$${(itemsSum+tax).toFixed(2)}`);
  }
  function setText(sel, text){
    const el = cart.querySelector(sel);
    if(el) el.textContent = text;
  }

  // 当数量变化时，监听你前面派发的事件来更新合计
  document.addEventListener('cart:change', ()=> updateTotals());
})();


(function(){
  // 本地计数 Map（当从商品卡加购但抽屉里还没渲染该行时，也能更新红点）
  const localCounts = new Map();

  // 计算 DOM 中已渲染行的总件数
  function domCount(){
    let sum = 0;
    document.querySelectorAll('.cart-line .qty').forEach(q=>{
      sum += Number(q.dataset.qty || 0);
    });
    return sum;
  }

  // 同步两个徽标
  function setBadges(total){
    const btnBadge = document.querySelector('[data-open-cart] .cart-badge');
    const headDot  = document.querySelector('.cart__count');
    if(btnBadge){
      btnBadge.textContent = total;
      btnBadge.classList.toggle('is-show', total > 0);
    }
    if(headDot){
      headDot.textContent = total;
      headDot.style.visibility = total > 0 ? 'visible' : 'hidden';
    }
  }

  // 当你的 totals 变化时调用它（你现有的 updateTotals 里最后加这一句也行）
  function refreshBadges(){
    // 取 DOM 里的数量与本地 Map 的数量，取较大者作为展示（两边都兼容）
    const mapSum = Array.from(localCounts.values()).reduce((a,b)=>a+b,0);
    const total  = Math.max(mapSum, domCount());
    setBadges(total);
  }

  // 监听你前面派发的购物车变更事件（来自商品卡 qty 控件）
  document.addEventListener('cart:change', (e)=>{
    const { sku, qty } = e.detail || {};
    if(sku!=null && qty!=null){
      localCounts.set(sku, Number(qty));
    }
    refreshBadges();
  });

  // 打开/关闭抽屉时也刷新一次（防止可见性状态没跟上）
  document.addEventListener('click', (e)=>{
    if(e.target.closest('[data-open-cart]') || e.target.closest('[data-close-cart]')){
      setTimeout(refreshBadges, 0);
    }
  });

  // 页面初始
  refreshBadges();
})();

(function(){
  function closeCart(){
    document.querySelector('.cart')?.classList.remove('is-open');
    document.body.classList.remove('cart-open');
  }
  document.addEventListener('click', (e)=>{
    const go = e.target.closest('[href="#checkout"], [data-go-checkout]');
    if(!go) return;

    // 先收起 drawer
    closeCart();

    // 再跳转到 checkout（若是 <a href="#checkout">，阻止默认以确保顺序）
    if (go.matches('a[href="#checkout"]')) {
      e.preventDefault();
      setTimeout(()=>{ location.hash = '#checkout'; }, 0);
    }
  });
})();



// // === Address form save (delegate) ===
// (function(){
//   function showModal(title, items){
//     const wrap = document.createElement('div');
//     wrap.className = 'modal';
//     wrap.innerHTML = `
//       <div class="modal__box" role="dialog" aria-modal="true">
//         <div class="modal__title">${title}</div>
//         <ul class="modal__list">${items.map(t=>`<li>${t}</li>`).join('')}</ul>
//         <button class="modal__close" type="button">OK</button>
//       </div>`;
//     document.body.appendChild(wrap);
//     wrap.addEventListener('click', (e)=>{ if(e.target.classList.contains('modal') || e.target.classList.contains('modal__close')) wrap.remove(); });
//   }

//   document.addEventListener('click', (e)=>{
//     const btn = e.target.closest('[data-save-address]');
//     if(!btn) return;

//     const form = btn.closest('.addr-form');
//     if(!form) return;

//     const required = [
//       ['firstName','First name'],
//       ['lastName','Last name'],
//       ['phone','Phone'],
//       ['street','Street'],
//       ['city','City'],
//       ['state','State'],
//       ['zip','ZIP']
//     ];

//     const missing = [];
//     required.forEach(([name,label])=>{
//       const el = form.querySelector(`[name="${name}"]`);
//       if(!el || !el.value.trim()) missing.push(label);
//     });

//     if(missing.length){
//       showModal('Please complete the following fields:', missing);
//       return;
//     }

//     // 保存成功的原型动作：跳回地址簿
//     window.location.hash = '#addressbook';
//   });
// })();


// // 只展示关键行
// const mapToAccount = new Set([
//   '#login','#signup','#account-registered',
//   '#onboard','#orderstatus',
//   '#addressbook','#edit-address'
// ]);
// const mapToTab = (h) => (mapToAccount.has(h) ? '#account' : h);




// // Segmented control: 切换 tab & 过滤卡片
// document.addEventListener('click', (e)=>{
//   const btn = e.target.closest('.seg__btn');
//   if(!btn) return;
//   const host = btn.closest('.orderstatus'); if(!host) return;

//   // active 标记
//   host.querySelectorAll('.seg__btn').forEach(b=>b.classList.toggle('is-active', b===btn));
//   // mode
//   const mode = btn.dataset.seg;     // 'progress' | 'shipped'
//   host.setAttribute('data-mode', mode);

//   // 过滤卡片
//   host.querySelectorAll('.order-card').forEach(card=>{
//     card.style.display = (card.dataset.tab === mode) ? '' : 'none';
//   });


  
// });

// 页面初次（确保只显示默认分组）
document.addEventListener('DOMContentLoaded', ()=>{
  document.querySelectorAll('.orderstatus').forEach(host=>{
    const mode = host.getAttribute('data-mode') || 'progress';
    host.querySelectorAll('.order-card').forEach(card=>{
      card.style.display = (card.dataset.tab === mode) ? '' : 'none';
    });
  });
});



// ========== Edit profile: 头像弹窗 ==========
// (function(){
//   // 打开弹窗
//   document.addEventListener('click', (e)=>{
//     const openBtn = e.target.closest('[data-open-avatar]');
//     if(!openBtn) return;
//     const page = openBtn.closest('.editprofile') || document;
//     const modal = page.querySelector('.modal--avatar');
//     if(modal) modal.hidden = false;
//   });

//   // 选择高亮
//   document.addEventListener('click', (e)=>{
//     const opt = e.target.closest('.avatar-opt');
//     if(!opt) return;
//     const grid = opt.closest('.avatar-grid');
//     grid.querySelectorAll('.avatar-opt').forEach(b=>b.classList.toggle('is-selected', b===opt));
//   });

//   // 保存/取消
//   document.addEventListener('click', (e)=>{
//     // 取消
//     if(e.target.closest('[data-avatar-cancel]')){
//       e.target.closest('.modal--avatar').hidden = true; return;
//     }
//     // 保存
//     const save = e.target.closest('[data-avatar-save]');
//     if(!save) return;
//     const modal = save.closest('.modal--avatar');
//     const picked = modal.querySelector('.avatar-opt.is-selected')?.dataset.src;
//     if(picked){
//       const form = document.querySelector('.profile-form');
//       form.querySelector('.avatar-preview img').src = picked;
//       form.querySelector('[name="avatar"]').value = picked;
//       // 可选：事件通知
//       document.dispatchEvent(new CustomEvent('profile:avatarChange', {detail:{src:picked}}));
//     }
//     modal.hidden = true;
//   });
// })();


// ========== Edit profile: 保存校验 ==========
(function(){
  // 简易弹窗（与地址页的 showModal 类似；若你已全局定义 showModal，可删掉这段）
  function showModal(title, items){
    const wrap = document.createElement('div');
    wrap.className = 'modal';
    wrap.innerHTML = `
      <div class="modal__box" role="dialog" aria-modal="true">
        <div class="modal__title">${title}</div>
        <ul class="modal__list">${items.map(t=>`<li>${t}</li>`).join('')}</ul>
        <button class="modal__close" type="button">OK</button>
      </div>`;
    document.body.appendChild(wrap);
    wrap.addEventListener('click', (e)=>{ if(e.target.classList.contains('modal') || e.target.classList.contains('modal__close')) wrap.remove(); });
  }

  document.addEventListener('click', (e)=>{
    const btn = e.target.closest('[data-save-profile]');
    if(!btn) return;

    const form = btn.closest('.profile-form');
    const required = [
      ['displayName','Display name'],
      
      ['email','Email']
    ];

    const missing = [];
    required.forEach(([name,label])=>{
      const el = form.querySelector(`[name="${name}"]`);
      if(!el || !el.value.trim()) missing.push(label);
    });

    // 电话 / 邮箱基本校验
    const phone = form.querySelector('[name="phone"]')?.value || '';
    const email = form.querySelector('[name="email"]')?.value || '';
    const phoneOk = /^\D*(\d\D*){10,}$/.test(phone);
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

 

    // TODO: 对接后端 API 保存表单
    // fetch('/api/profile', {method:'POST', body: new FormData(form)})

    // 原型：保存后回到 account
    window.location.hash = '#account';
  });
})();



// ------- 兜底：如果没有触发 page:ready，这里用 DOMContentLoaded 保障一次 -------
(function(){
  if(!window.__pageReadyWired){
    window.__pageReadyWired = true;
    document.addEventListener('DOMContentLoaded', ()=> {
      if(location.hash === '#explore') initExploreCats(document);
    });
  }
})();

// ====== 一级 -> 二级 分类映射（只英文，来自你提供的表） ======
const CAT_MAP = {
  all: [
    { id:'all',           label:'all',           icon:'👌' },
  ],

  instant: [
    { id:'noodles',           label:'Noodles',           icon:'🍜' },
    { id:'rice',              label:'Rice',              icon:'🍚' },
    { id:'crispy-noodles',    label:'Crispy noodles',    icon:'🥢' },
    { id:'chinese-instant',   label:'Chinese instant',   icon:'🥣' },
    { id:'canned-desserts',   label:'Canned desserts',   icon:'🍮' },
    { id:'canned-ingredients',label:'Canned ingredients',icon:'🥫' },
  ],
  drinks: [
    { id:'powder',        label:'Powder',        icon:'🫙' },
    { id:'water',         label:'Water',         icon:'💧' },
    { id:'tea',           label:'Tea',           icon:'🫖' },
    { id:'juice',         label:'Juice',         icon:'🧃' },
    { id:'sodas',         label:'Sodas',         icon:'🥤' },
    { id:'coffee',        label:'Coffee',        icon:'☕️' },
    { id:'milk-tea',      label:'Milk tea',      icon:'🧋' },
    { id:'energy-drink',  label:'Energy drink',  icon:'⚡️' },
    { id:'milk',          label:'Milk',          icon:'🥛' },
    { id:'yogurt',        label:'Yogurt',        icon:'🍶' },
  ],
  crisps: [
    { id:'potato',    label:'Potato',    icon:'🥔' },
    { id:'corn',      label:'Corn',      icon:'🌽' },
    { id:'rice-cake', label:'Rice cake', icon:'🍘' },
    { id:'sweet',     label:'Sweet',     icon:'🍭' },
    { id:'salty',     label:'Salty',     icon:'🧂' },
  ],
  pastry: [
    { id:'cookies',        label:'Cookies',        icon:'🍪' },
    { id:'biscuits',       label:'Biscuits',       icon:'🍘' },
    { id:'western-pastry', label:'Western pastry', icon:'🥐' },
    { id:'eastern-pastry', label:'Eastern pastry', icon:'🥮' },
  ],
  sweets: [
    { id:'candy',     label:'Candy',     icon:'🍬' },
    { id:'milky',     label:'Milky',     icon:'🥛' },
    { id:'chocolate', label:'Chocolate', icon:'🍫' },
    { id:'candy-toys',label:'Candy toys',icon:'🧸' },
    { id:'puddings',  label:'Puddings',  icon:'🍮' },
  ],
  meat: [
    { id:'duck',          label:'Duck',            icon:'🦆' },
    { id:'chicken',       label:'Chicken',         icon:'🍗' },
    { id:'beef',          label:'Beef',            icon:'🥩' },
    { id:'pork',          label:'Pork',            icon:'🍖' },
    { id:'fish',          label:'Fish',            icon:'🐟' },
    { id:'egg-sausage',   label:'Egg & sausage',   icon:'🥚' },
  ],
  vegan: [
    { id:'chinese-vegan', label:'Chinese vegan snack', icon:'🥢' },
    { id:'seaweed',       label:'Seaweed',             icon:'🌿' },
    { id:'bean-products', label:'Bean products',       icon:'🫘' },
  ],
  nuts: [
    { id:'dry-fruits', label:'Dry fruits', icon:'🍑' },
    { id:'nuts',       label:'Nuts',       icon:'🥜' },
  ],
  freezed: [
    { id:'milk-chilled',     label:'Milk',       icon:'🥛' },
    { id:'yogurt-chilled',   label:'Yogurt',     icon:'🍶' },
    { id:'beverages-chilled',label:'Beverages',  icon:'🥤' },
    { id:'ice-cream',        label:'Ice-cream',  icon:'🍨' },
  ],
  seasoning: [
    { id:'kitchen',  label:'Kitchen',   icon:'🍳' },
    { id:'spices',   label:'Spices',    icon:'🧂' },
    { id:'soup-base',label:'Soup base', icon:'🥣' },
    { id:'pickles',  label:'Pickles',   icon:'🥒' },
  ],
  daily: [
    // 目前留空；以后补
  ]
};

// ====== 初始化 + 事件（在 #explore 页加载后调用） ======
document.addEventListener('page:ready', (e)=>{
  if(e.detail?.hash === '#explore') initExploreCats(document);
});

function initExploreCats(root){
  const host = root || document;
  const catBtns = host.querySelectorAll('.cat1 .cat1__btn');
  const listEl  = host.querySelector('#cat2List');
  const tpl     = host.getElementById ? host.getElementById('tpl-cat2-pill') : document.getElementById('tpl-cat2-pill');
  if(!catBtns.length || !listEl || !tpl) return;

  // 初次渲染：取当前 active 的一级，没有则取第一个
  const activeCat = host.querySelector('.cat1__item.is-active .cat1__btn')?.dataset.cat
                 || catBtns[0].dataset.cat || 'all';
  renderSubcats(activeCat, host);

  // 一级点击：高亮 + 重新渲染二级
  host.addEventListener('click', (ev)=>{
    const btn = ev.target.closest('.cat1__btn');
    if(!btn) return;
    const cat = btn.dataset.cat;
    // 高亮
    host.querySelectorAll('.cat1__item').forEach(li => li.classList.toggle('is-active', li.contains(btn)));
    // 渲染二级
    renderSubcats(cat, host);
    // 告知外部（可用来筛选商品）
    document.dispatchEvent(new CustomEvent('explore:catChange',{ detail:{ cat } }));
  });

  // 二级点击：高亮 + 通知（用于筛选商品）
  host.addEventListener('click', (ev)=>{
    const pill = ev.target.closest('.cat2__pill');
    if(!pill) return;
    const ul = pill.closest('.cat2__list');
    ul.querySelectorAll('.cat2__pill').forEach(b=>b.classList.remove('is-active'));
    pill.classList.add('is-active');

    const cat = host.querySelector('.cat1__item.is-active .cat1__btn')?.dataset.cat;
    const sub = pill.dataset.sub;
    document.dispatchEvent(new CustomEvent('explore:subcatChange',{ detail:{ cat, sub }}));
  });

  function renderSubcats(catKey, scope){
    const arr = CAT_MAP[catKey] || [];
    listEl.innerHTML = '';
    arr.forEach((s, i)=>{
      const frag = tpl.content.cloneNode(true);
      const btn  = frag.querySelector('.cat2__pill');
      btn.dataset.sub = s.id;
      frag.querySelector('.cat2__icon').textContent = s.icon || '•';
      frag.querySelector('.cat2__label').textContent = s.label;
      if(i===0) btn.classList.add('is-active');     // 默认选中第一项
      listEl.appendChild(frag);
    });
  }
}




document.addEventListener('click', e=>{
  const t = e.target.closest('#sortDesktopToggle'); if(!t) return;
  t.setAttribute('aria-expanded', t.getAttribute('aria-expanded') !== 'true');
});


// === Explore: desktop sort dropdown (robust 版) ===
document.addEventListener('click', function(e){
  // 1) 切换开关
  const toggle = e.target.closest('.js-sort-toggle');
  if (toggle) {
    e.preventDefault();
    e.stopPropagation();

    const box  = toggle.closest('.sort-desktop');
    const open = box.classList.contains('is-open');
    box.classList.toggle('is-open', !open);
    toggle.setAttribute('aria-expanded', String(!open));
    return;
  }

  // 2) 点选项
  const opt = e.target.closest('.sort-desktop .sort-menu .sort-option');
  if (opt) {
    e.preventDefault();
    e.stopPropagation();

    const box   = opt.closest('.sort-desktop');
    const label = box.querySelector('.js-sort-label');
    const btn   = box.querySelector('.js-sort-toggle');

    box.querySelectorAll('.sort-option')
       .forEach(o => o.classList.toggle('active', o === opt));
    if (label) label.textContent = opt.textContent.trim();

    box.classList.remove('is-open');
    if (btn) btn.setAttribute('aria-expanded','false');

    document.dispatchEvent(new CustomEvent('explore:sort', {
    
      detail: { key: opt.dataset.sort }  // 'price_asc' | 'price_desc'
    }));
    return;
  }

  // 3) 点击外部关闭
  document.querySelectorAll('.sort-desktop.is-open').forEach(box=>{
    if (!e.target.closest('.sort-desktop')) {
      box.classList.remove('is-open');
      const btn = box.querySelector('.js-sort-toggle');
      if (btn) btn.setAttribute('aria-expanded','false');
    }
  });
});




// Mobile Sort Sheet open/close + choose
(() => {
  const sheet = document.getElementById('sortSheet');
  if(!sheet) return;

  function open(){ sheet.classList.add('is-open'); sheet.removeAttribute('aria-hidden'); document.body.classList.add('sort-open'); }
  function close(){ sheet.classList.remove('is-open'); sheet.setAttribute('aria-hidden','true'); document.body.classList.remove('sort-open'); }

  // 打开
  document.addEventListener('click', (e)=>{
    if(e.target.closest('#sortMobileBtn')){ open(); }
  });
  // 关闭（X/背景）
  document.addEventListener('click', (e)=>{
    if(e.target.closest('[data-close-sort]')){ close(); }
  });
  // 选项：高亮 -> 更新标签 -> 通知外部 -> 关闭
  document.addEventListener('click', (e)=>{
    const opt = e.target.closest('.sortsheet .sort-option');
    if(!opt) return;
  
    sheet.querySelectorAll('.sort-option').forEach(o=>o.classList.toggle('active', o===opt));
    const key = opt.dataset.sort;
    const label = opt.textContent.trim();
    // 更新桌面标签（可选）
    const labelEl = document.getElementById('sortLabel');
    if(labelEl) labelEl.textContent = label;
    // 通知产品区去排序（你可在别处监听这个事件）
    document.dispatchEvent(new CustomEvent('sort:change', { detail:{ key, label } }));
    close();
  });
})();



// ===== PDP gallery（正方形 + thumbs 可点 + 自动轮播） =====
function initPdpGallery(){
  const root = document.querySelector('.pdp'); if(!root) return;

  const slides = [...root.querySelectorAll('.pdp-stage .pdp-slide, .pdp-stage .pdp-img')];
  const thumbs = [...root.querySelectorAll('.pdp-thumb')];
  if(!slides.length || !thumbs.length) return;

  let idx = 0, timerId;

  function show(i){
    idx = (i + slides.length) % slides.length;
    slides.forEach(s => s.classList.toggle('is-active', +s.dataset.idx === idx));
    thumbs.forEach(t => t.classList.toggle('is-active', +t.dataset.idx === idx));
  }
  function restart(){
    clearInterval(timerId);
    timerId = setInterval(()=> show(idx+1), 2500);
  }

  root.addEventListener('click', e=>{
    const t = e.target.closest('.pdp-thumb'); if(!t) return;
    show(+t.dataset.idx || 0);
    restart();
  });

  // hover 舞台暂停
  const stage = root.querySelector('.pdp-stage');
  stage.addEventListener('mouseenter', ()=> clearInterval(timerId));
  stage.addEventListener('mouseleave', restart);

  show(0); restart();
}

// 保证在详情页加载后初始化（你的 hash router 成功加载 partial 后要派发 page:ready）
document.addEventListener('page:ready', (e)=>{
  if(e.detail?.hash === '#productdetail') initPdpGallery();
});
// 兜底：直接打开 productdetail.html 时
document.addEventListener('DOMContentLoaded', ()=> {
  if (location.hash === '#productdetail') initPdpGallery();
});




// // 打开 checkout 时禁止底层滚动；根据设备默认展开/收起 order summary
// document.addEventListener('page:ready', (e)=>{
//   if(e.detail?.hash === '#checkout'){
//     document.body.classList.add('modal-open');

//   }
// });

// // 关闭按钮（← 或点毛玻璃）
// document.addEventListener('click', (e)=>{
//   const close = e.target.closest('[data-close-checkout]');
//   if(!close) return;
//   // 返回上一页（通常是 cart 抽屉步骤）
//   history.back();
// });

// 简单前端校验（phone/zip）
document.addEventListener('click', (e)=>{
  if(!e.target.matches('#placeOrderBtn')) return;
  const f = document.getElementById('chkForm');
  const miss = [];

  const need = ['firstName','lastName','street','city','zip','phone'];
  need.forEach(n=>{
    const el = f.querySelector(`[name="${n}"]`);
    if(!el || !el.value.trim()) miss.push(n);
  });

  const zip = f.querySelector('[name="zip"]')?.value.trim();
  if(zip && !/^\d{5}$/.test(zip)) miss.push('ZIP (5 digits)');

  const phone = f.querySelector('[name="phone"]')?.value;
  const phoneOk = /^\D*(\d\D*){10,}$/.test(phone||'');
  if(!phoneOk) miss.push('Phone (10 digits)');

  if(!document.getElementById('agree').checked) miss.push('Shipping agreement');

  if(miss.length){
    alert('Please complete: ' + miss.join(', '));
    return;
  }

  // TODO: 这里调用后端下单 API
  alert('Order placed (prototype).');
});



// 路由里加： '#coupon': 'pages/fetch-coupon.html'

document.addEventListener('page:ready', (e)=>{
  if(e.detail?.hash === '#coupon') initCouponFetch(document);
});

// coupon 数据库（示例）
const COUPON_LIBRARY = {
  'FREE-NOODLE': {
    type: 'Gift with purchase',
    rule: 'Free Gewez Spicy Chicken Crispy Noodle Snack on orders ≥ $9.99',
    exp:  '2025-10-01',
    terms:'One coupon per order.',
    cls:  'coupon--gift'
  },
  'OFF20': {
    type: 'Discount',
    rule: '20% off on orders ≥ $20.99',
    exp:  '2025-10-23',
    terms:'Discount capped at $20.',
    cls:  'coupon--discount'
  }
};

function initCouponFetch(root){
  const page = root.querySelector('.coupon-page') || document;
  const grid = page.querySelector('#couponGrid');
  const tpl  = page.querySelector('#tpl-coupon-card');

  // 打开输入弹窗
  page.addEventListener('click', (e)=>{
    const open = e.target.closest('[data-open-coupon-modal]');
    if(!open) return;

    const wrap = document.createElement('div');
    wrap.className = 'modal';
    wrap.innerHTML = `
      <div class="modal__box" role="dialog" aria-modal="true">
        <div class="modal__title">Enter your code</div>
        <div class="modal__row">
          <input class="modal__input" type="text" name="coupon" placeholder="Enter code (e.g., OFF20)">
        </div>
        <div class="modal__actions">
          <button class="btn btn--ghost" data-close>Cancel</button>
          <button class="btn btn--primary" data-fetch>Fetch</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);

    // 关闭
    wrap.addEventListener('click', (ev)=>{
      if(ev.target.classList.contains('modal') || ev.target.matches('[data-close]')) wrap.remove();
    });

    // 提交
    wrap.querySelector('[data-fetch]').addEventListener('click', ()=>{
      const code = wrap.querySelector('input[name="coupon"]').value.trim().toUpperCase();
      const data = COUPON_LIBRARY[code];
      if(!data){ alert('Invalid or unsupported code. Try FREE-NOODLE or OFF20.'); return; }
      addCoupon(grid, tpl, data);
      wrap.remove();
    });
  });

  function addCoupon(grid, tpl, data){
    // 如果已存在同类型/同 rule，可选择去重；这里简单追加
    const node = tpl.content.cloneNode(true);
    const card = node.querySelector('.coupon');
    card.classList.add(data.cls);
    card.querySelector('.coupon__type').textContent = data.type;
    card.querySelector('.coupon__rule').textContent = data.rule;
    card.querySelector('.coupon__exp span').textContent   = data.exp;
    card.querySelector('.coupon__terms span').textContent = data.terms;
    grid.prepend(node); // 最新的在最上
  }
}


// === Checkout coupon dropdown ===
document.addEventListener('click', function(e){
  // 打开/关闭
  const toggle = e.target.closest('.coupon-select .coupon-toggle');
  if (toggle) {
    e.preventDefault();
    const box = toggle.closest('.coupon-select');
    const open = box.classList.contains('is-open');
    document.querySelectorAll('.coupon-select.is-open').forEach(b=>{
      if (b!==box){ b.classList.remove('is-open'); b.querySelector('.coupon-toggle')?.setAttribute('aria-expanded','false'); }
    });
    box.classList.toggle('is-open', !open);
    toggle.setAttribute('aria-expanded', String(!open));
    return;
  }

  // 选择一张
  const opt = e.target.closest('.coupon-select .coupon-opt');
  if (opt) {
    e.preventDefault();
    const box    = opt.closest('.coupon-select');
    const toggle = box.querySelector('.coupon-toggle');
    // 只保留一个选中
    box.querySelectorAll('.coupon-opt').forEach(o=> o.setAttribute('aria-selected','false'));
    opt.setAttribute('aria-selected','true');

    // 更新按钮文案
    toggle.classList.add('has-coupon');
    toggle.textContent = `${opt.dataset.code} — ${opt.dataset.rule}`;

    // 把选择写到结算摘要（checkout 卡片里应有 .sum__couponText）
    const couponText = document.querySelector('.checkout .sum__couponText');
    if (couponText) couponText.textContent = `${opt.dataset.code} — ${opt.dataset.rule}`;

    // 关闭菜单
    box.classList.remove('is-open');
    toggle.setAttribute('aria-expanded','false');

    // 可选：派发事件，给你总价计算用
    document.dispatchEvent(new CustomEvent('checkout:couponChange', {
      detail: { code: opt.dataset.code, type: opt.dataset.type, rule: opt.dataset.rule }
    }));
    return;
  }

  // 点外面关闭
  if (!e.target.closest('.coupon-select')) {
    document.querySelectorAll('.coupon-select.is-open').forEach(box=>{
      box.classList.remove('is-open');
      box.querySelector('.coupon-toggle')?.setAttribute('aria-expanded','false');
    });
  }
});





// 路由里记得加： '#search': 'pages/search.html'

document.addEventListener('page:ready', (e)=>{
  if(e.detail?.hash === '#search') initSearchFilters(document);
});

function initSearchFilters(root){
  const page = root.querySelector('.search-page') || document;
  const drawer = page.querySelector('.filter-drawer');

  // 打开/关闭（mobile）
  page.querySelector('[data-open-filter]')?.addEventListener('click', ()=>{
    drawer.hidden = false;
    requestAnimationFrame(()=> drawer.classList.add('is-open'));
    document.body.classList.add('modal-open');
  });
  page.addEventListener('click', (e)=>{
    if(e.target.closest('[data-close-filter]')){
      drawer.classList.remove('is-open');
      setTimeout(()=>{ drawer.hidden = true; }, 220);
      document.body.classList.remove('modal-open');
    }
    if(e.target.classList.contains('filter-drawer__scrim')){
      drawer.classList.remove('is-open');
      setTimeout(()=>{ drawer.hidden = true; }, 220);
      document.body.classList.remove('modal-open');
    }
  });

  // Reset：把标了 data-default 的选项勾回去（桌面与移动各自生效）
  page.querySelectorAll('[data-filter-reset]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      // 桌面面板
      page.querySelectorAll('.filter-panel input[type="radio"][data-default]').forEach(i=>{ i.checked = true; });
      // 抽屉
      page.querySelectorAll('.filter-drawer input[type="radio"][data-default]').forEach(i=>{ i.checked = true; });
    });
  });

  // Apply：此处只关闭抽屉并留出钩子；实际筛选交给后台或你现有的前端逻辑
  page.querySelectorAll('[data-filter-apply]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      // TODO: 读取已选值 -> 发起搜索 / 过滤产品
      if(!drawer.hidden){
        drawer.classList.remove('is-open');
        setTimeout(()=>{ drawer.hidden = true; }, 220);
        document.body.classList.remove('modal-open');
      }
    });
  });
}

(function(){
  // 打开
  document.addEventListener('click', (e)=>{
    const btn = e.target.closest('[data-open-lang]');
    if(!btn) return;
    e.preventDefault();

    const wrap = document.createElement('div');
    wrap.className = 'modal';
    wrap.innerHTML = `
      <div class="modal__box" role="dialog" aria-modal="true">
        <div class="modal__title">Language</div>
        <div class="modal__row" style="display:flex; gap:8px; flex-wrap:wrap;">
          <label class="pill"><input type="radio" name="lang" value="zh"> 中文</label>
          <label class="pill"><input type="radio" name="lang" value="en" checked> English</label>
        </div>
        <div class="modal__actions">
          <button class="btn btn--ghost" data-close>Cancel</button>
          <button class="btn btn--primary" data-apply-lang>Apply</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);
  });

  // 交互
  document.addEventListener('click', (e)=>{
    if(e.target.matches('[data-apply-lang]')){
      const lang = document.querySelector('input[name="lang"]:checked')?.value || 'en';
      document.documentElement.lang = (lang === 'zh' ? 'zh' : 'en');
      localStorage.setItem('lang', lang);
      e.target.closest('.modal')?.remove();
      return;
    }
    if(e.target.classList.contains('modal') || e.target.matches('.modal [data-close]')){
      e.target.closest('.modal')?.remove();
    }
  });

  // 初始加载沿用保存的语言
  const saved = localStorage.getItem('lang');
  if(saved) document.documentElement.lang = saved;
})();





