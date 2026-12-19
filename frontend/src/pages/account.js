import { initPage } from '../app.js';
import { el } from '../lib/dom.js';
import { MIN_PASSWORD_LENGTH } from '../config/constants.js';
import { updateProfile, updatePassword, getMyUsername } from '../services/auth.js';
import { listAddresses, createAddress, updateAddress, deleteAddress, setDefaultAddress } from '../services/addresses.js';
import { FormField, setFieldError, checkFields, FormError, submitForm } from '../components/ui/FormField.js';
import { Button, runAction, PillButton } from '../components/ui/Button.js';
import { Icon } from '../components/ui/Icon.js';
import { openDrawer } from '../components/ui/Drawer.js';
import { showToast } from '../components/ui/Toast.js';
import { confirmDialog } from '../components/common/ConfirmDialog.js';
import { LoadingSkeleton, loadInto } from '../components/common/States.js';
import { renderLeafPage } from '../components/common/LeafPage.js';
import { AddressForm, PHONE_PATTERN } from '../components/account/AddressForm.js';
import { Section, SECTION_CLASS, SectionTitle, DefaultBadge } from '../components/ui/Section.js';
import { SummaryHero } from '../components/ui/SummaryHero.js';

const USERNAME_PATTERN = /^[a-z0-9_.]{3,30}$/; // phải khớp CHECK của profiles.username
const USERNAME_UNIQUE_VIOLATION = '23505'; // mã lỗi Postgres khi trùng giá trị duy nhất
// scroll-mt: chừa chỗ cho thanh header khi bấm menu cuộn tới từng mục
const sectionClass = `${SECTION_CLASS} scroll-mt-24`;

/** Hồ sơ: chỉ sửa được họ tên và số điện thoại (database chỉ cấp quyền 2 cột này). */
function ProfileSection(profile, username, onNameSaved) {
  const formError = FormError();
  const submit = Button({ label: 'Lưu thay đổi', type: 'submit' });
  const form = el('form', { className: 'space-y-4', attrs: { novalidate: true } }, [
    el('div', { className: 'grid grid-cols-1 gap-4 sm:grid-cols-2' }, [
      FormField({ name: 'username', label: 'Tên đăng nhập', autocomplete: 'username', maxLength: 30, value: username ?? '', hint: '3–30 ký tự: chữ thường không dấu, số, _ hoặc .' }),
      el('div', { className: 'space-y-1' }, [
        el('p', { className: 'text-sm font-medium text-stone-700', text: 'Email' }),
        el('p', { className: 'flex min-h-11 items-center break-all rounded-lg border border-stone-200 bg-stone-100/70 px-3 text-base text-stone-600', text: profile.email }),
        el('p', { className: 'text-xs text-stone-500', text: 'Email dùng để đăng nhập nên không đổi được.' }),
      ]),
    ]),
    el('div', { className: 'grid grid-cols-1 gap-4 sm:grid-cols-2' }, [
      FormField({ name: 'fullName', label: 'Họ và tên', required: true, autocomplete: 'name', maxLength: 100, value: profile.full_name ?? '' }),
      FormField({ name: 'phone', label: 'Số điện thoại', type: 'tel', autocomplete: 'tel', maxLength: 15, value: profile.phone ?? '' }),
    ]),
    formError,
    el('div', { className: 'flex justify-end' }, [submit]),
  ]);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const fullName = form.fullName.value.trim();
    const phone = form.phone.value.trim();
    const newUsername = form.username.value.trim().toLowerCase();
    if (!checkFields(form, [
      ['username', newUsername && !USERNAME_PATTERN.test(newUsername), 'Tên đăng nhập gồm 3–30 ký tự: chữ thường không dấu, số, _ hoặc .'],
      ['fullName', !fullName, 'Vui lòng nhập họ tên.'],
      ['phone', phone && !PHONE_PATTERN.test(phone), 'Số điện thoại gồm 8–15 chữ số.'],
    ])) return;

    submitForm(submit, formError, async () => {
      await updateProfile({ fullName, phone, username: newUsername });
      form.username.value = newUsername;
      onNameSaved(fullName);
      showToast('Đã lưu thông tin', 'success');
    }, {
      busy: 'Đang lưu...',
      onError: (error) => {
        if (error?.code !== USERNAME_UNIQUE_VIOLATION) return false;
        setFieldError(form, 'username', 'Tên đăng nhập này đã có người dùng, bạn chọn tên khác nhé.');
        return true;
      },
    });
  });

  return el('section', { className: sectionClass, attrs: { id: 'profile', 'aria-labelledby': 'profile-title' } }, [
    SectionTitle('Thông tin cá nhân', 'profile-title', 'user'), form,
  ]);
}

/** Sổ địa chỉ: thẻ cho từng địa chỉ; thêm / sửa mở trong ngăn kéo; xóa và đặt mặc định ngay trên thẻ. */
function AddressSection() {
  const body = el('div');
  const section = el('section', { className: sectionClass, attrs: { id: 'addresses', 'aria-labelledby': 'addresses-title' } }, [
    el('div', { className: 'flex flex-wrap items-center justify-between gap-3' }, [
      SectionTitle('Sổ địa chỉ', 'addresses-title', 'location'),
      PillButton({ label: '+ Thêm địa chỉ', onClick: () => openAddressDrawer(null) }),
    ]),
    body,
  ]);

  // Thao tác trên thẻ địa chỉ: khóa nút, báo kết quả, thành công thì tải lại danh sách
  const act = async (button, task, busy, success) => {
    if (await runAction(button, task, { busy, success })) load();
  };

  function openAddressDrawer(address) {
    const isNew = !address;
    const drawer = openDrawer({ title: isNew ? 'Thêm địa chỉ' : 'Sửa địa chỉ', content: el('div') });
    const form = AddressForm({
      initial: address ?? {},
      submitLabel: isNew ? 'Thêm địa chỉ' : 'Lưu thay đổi',
      onSubmit: async (data) => {
        if (address) await updateAddress(address.id, data); else await createAddress(data);
        drawer.close();
        showToast(isNew ? 'Đã thêm địa chỉ' : 'Đã lưu địa chỉ', 'success');
        load();
      },
      onCancel: () => drawer.close(),
    });
    drawer.setContent(el('div', { className: 'space-y-4' }, [
      SummaryHero({
        icon: 'location',
        title: isNew ? 'Địa chỉ mới' : address.recipient_name,
        subtitle: isNew ? 'Nơi nhận hàng' : `${address.ward}, ${address.province}`,
        badge: address?.is_default ? DefaultBadge() : null,
      }),
      Section('address-form-title', 'Thông tin nhận hàng', 'truck', [form,
      ]),
    ]));
  }

  const linkButton = 'min-h-10 cursor-pointer rounded-full px-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60';

  const AddressCard = (address) => {
    const setDefault = address.is_default ? null : el('button', {
      className: `${linkButton} -ml-3 text-brand-700 hover:bg-cream-100`,
      text: 'Đặt làm mặc định', attrs: { type: 'button' },
    });
    setDefault?.addEventListener('click', () => act(setDefault, () => setDefaultAddress(address.id), 'Đang đổi...', 'Đã đổi địa chỉ mặc định'));

    const remove = el('button', { className: `${linkButton} text-red-700 hover:bg-red-50`, text: 'Xóa', attrs: { type: 'button', 'aria-label': `Xóa địa chỉ của ${address.recipient_name}` } });
    remove.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Xóa địa chỉ?', message: 'Đơn hàng đã đặt không bị ảnh hưởng.', confirmLabel: 'Xóa', danger: true });
      if (ok) act(remove, () => deleteAddress(address.id), 'Đang xóa...', 'Đã xóa địa chỉ');
    });

    return el('li', {
      className: `flex flex-col gap-3 rounded-2xl border bg-cream-50/70 p-4 shadow-sm transition hover:shadow-md ${address.is_default ? 'border-brand-500' : 'border-earth-300/70'}`,
    }, [
      el('div', { className: 'flex items-start gap-3' }, [
        el('span', { className: 'flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700' }, [Icon({ name: 'location' })]),
        el('div', { className: 'min-w-0 flex-1' }, [
          el('p', { className: 'break-words text-base font-medium leading-6 text-stone-900', text: address.recipient_name }),
          el('p', { className: 'text-sm text-stone-600', text: address.recipient_phone }),
        ]),
        address.is_default ? DefaultBadge() : null,
      ]),
      el('p', { className: 'break-words text-sm text-stone-700', text: `${address.street_address}, ${address.ward}, ${address.province}` }),
      el('div', { className: 'mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-earth-300/40 pt-3' }, [
        setDefault ?? el('span'),
        el('div', { className: 'flex items-center gap-1' }, [
          remove,
          PillButton({ label: 'Sửa', ariaLabel: `Sửa địa chỉ của ${address.recipient_name}`, onClick: () => openAddressDrawer(address) }),
        ]),
      ]),
    ]);
  };

  const EmptyAddresses = () => el('div', { className: 'flex flex-col items-center gap-2 rounded-2xl border border-dashed border-earth-300 px-6 py-8 text-center' }, [
    el('span', { className: 'flex size-12 items-center justify-center rounded-full bg-brand-100 text-lg text-brand-700' }, [Icon({ name: 'location' })]),
    el('p', { className: 'font-medium text-stone-800', text: 'Chưa có địa chỉ' }),
    el('p', { className: 'text-sm text-stone-500', text: 'Thêm địa chỉ để đặt hàng nhanh hơn.' }),
  ]);

  const load = loadInto(body, {
    load: listAddresses,
    skeleton: () => LoadingSkeleton({ count: 2 }),
    empty: EmptyAddresses,
    draw: (addresses) => el('ul', { className: 'grid grid-cols-1 gap-3 sm:grid-cols-2' }, addresses.map(AddressCard)),
  });
  load();
  return section;
}

function PasswordSection() {
  const formError = FormError();
  const submit = Button({ label: 'Đổi mật khẩu', type: 'submit' });
  const form = el('form', { className: 'space-y-4', attrs: { novalidate: true } }, [
    el('div', { className: 'grid grid-cols-1 gap-4 sm:grid-cols-2' }, [
      FormField({ name: 'password', label: 'Mật khẩu mới', type: 'password', required: true, autocomplete: 'new-password', revealable: true, hint: `Ít nhất ${MIN_PASSWORD_LENGTH} ký tự.` }),
      FormField({ name: 'confirm', label: 'Nhập lại mật khẩu mới', type: 'password', required: true, autocomplete: 'new-password', revealable: true }),
    ]),
    formError,
    el('div', { className: 'flex justify-end' }, [submit]),
  ]);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const password = form.password.value;
    if (!checkFields(form, [
      ['password', password.length < MIN_PASSWORD_LENGTH, `Mật khẩu cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`],
      ['confirm', form.confirm.value !== password, 'Mật khẩu nhập lại không khớp.'],
    ])) return;

    submitForm(submit, formError, async () => {
      await updatePassword(password);
      form.reset();
      showToast('Đã đổi mật khẩu', 'success');
    }, { busy: 'Đang lưu...' });
  });

  return el('section', { className: sectionClass, attrs: { id: 'password', 'aria-labelledby': 'password-title' } }, [
    SectionTitle('Đổi mật khẩu', 'password-title', 'lock'), form,
  ]);
}

/**
 * Cột bên trái: thẻ người dùng + menu.
 * Mục trong trang (profile, addresses, password) cuộn tới đúng phần và sáng lên theo chỗ đang xem; mục còn lại sang trang khác.
 * Trên điện thoại menu là một hàng nút cuộn ngang, trên máy tính là cột dọc dính theo khi cuộn.
 */
function AccountSidebar(profile) {
  const displayName = (name) => name?.trim() || 'Chưa đặt tên';
  const nameEl = el('p', { className: 'truncate text-base font-semibold leading-6', text: displayName(profile.full_name) });
  const avatarEl = el('span', { className: 'flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-800 text-lg font-semibold uppercase ring-1 ring-white/20' });
  const setName = (name) => {
    nameEl.textContent = displayName(name);
    avatarEl.textContent = (name?.trim() || profile.email || '?').charAt(0);
  };
  setName(profile.full_name);

  const itemClass = 'flex min-h-11 shrink-0 items-center gap-3 whitespace-nowrap rounded-xl px-3 text-sm font-medium text-stone-700 transition-colors hover:bg-cream-100 '
    + 'aria-[current=true]:bg-brand-100 aria-[current=true]:text-brand-800';
  const iconBox = (name) => el('span', { className: 'flex size-5 shrink-0 items-center justify-center text-brand-600' }, [Icon({ name })]);

  const sections = [
    { id: 'profile', label: 'Thông tin cá nhân', icon: 'user' },
    { id: 'addresses', label: 'Sổ địa chỉ', icon: 'location' },
    { id: 'password', label: 'Đổi mật khẩu', icon: 'lock' },
  ];
  const sectionLinks = new Map(sections.map(({ id, label, icon }) => [id, el('a', {
    className: itemClass, attrs: { href: `#${id}` },
  }, [iconBox(icon), label])]));

  const setCurrent = (id) => sectionLinks.forEach((link, key) => {
    if (key === id) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
  });

  sectionLinks.forEach((link, id) => link.addEventListener('click', (event) => {
    event.preventDefault();
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(id)?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    chosen = id; // trang ngắn không cuộn tới đầu mục được: giữ mục vừa bấm sáng cho đến khi người dùng tự cuộn
    setCurrent(id);
  }));

  // Sáng mục đang xem: mục cuối cùng có đầu nằm trên vạch 140px; cuộn tới đáy trang thì mục cuối sáng (trừ khi vừa bấm chọn một mục)
  const ids = sections.map((section) => section.id);
  let waiting = false;
  let chosen = null;
  const updateCurrent = () => {
    waiting = false;
    if (chosen) return;
    const atBottom = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    let current = ids[0];
    for (const id of ids) {
      const node = document.getElementById(id);
      if (node && node.getBoundingClientRect().top <= 140) current = id;
    }
    setCurrent(atBottom ? ids[ids.length - 1] : current);
  };
  window.addEventListener('scroll', () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(updateCurrent);
  }, { passive: true });
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((type) => window.addEventListener(type, () => { chosen = null; }, { passive: true }));
  requestAnimationFrame(updateCurrent);

  const pageLink = (label, icon, href) => el('a', { className: itemClass, attrs: { href } }, [
    iconBox(icon), label,
    el('span', { className: 'ml-auto hidden text-xs text-stone-400 lg:inline' }, [Icon({ name: 'next' })]),
  ]);

  const nav = el('nav', { className: 'flex gap-1 overflow-x-auto p-2 lg:flex-col lg:overflow-visible', attrs: { 'aria-label': 'Mục tài khoản' } }, [
    ...sectionLinks.values(),
    el('span', { className: 'my-1 hidden h-px bg-earth-300/40 lg:block', attrs: { 'aria-hidden': 'true' } }),
    pageLink('Đơn hàng của tôi', 'box', '/orders.html'),
    pageLink('Yêu thích', 'heart', '/favorites.html'),
  ]);

  const element = el('aside', { className: 'overflow-hidden rounded-2xl bg-white/70 shadow-sm ring-1 ring-earth-300/50 lg:sticky lg:top-20' }, [
    el('div', { className: 'flex items-center gap-3 bg-brand-700 p-4 text-cream-50' }, [
      avatarEl,
      el('div', { className: 'min-w-0 flex-1' }, [
        nameEl,
        el('p', { className: 'text-sm text-cream-200', text: profile.role === 'ADMIN' ? 'Quản trị viên' : 'Khách hàng' }),
      ]),
    ]),
    nav,
  ]);
  return { element, setName };
}

initPage({
  title: 'Tài khoản',
  access: 'customer',
  render: async (main, { profile }) => {
    const username = await getMyUsername();
    const sidebar = AccountSidebar(profile);
    renderLeafPage(main, { id: 'account-title', title: 'Tài khoản' }, [
      el('div', { className: 'grid grid-cols-1 gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start' }, [
        sidebar.element,
        el('div', { className: 'min-w-0 space-y-6' }, [ProfileSection(profile, username, sidebar.setName), AddressSection(), PasswordSection()]),
      ]),
    ]);
  },
});
