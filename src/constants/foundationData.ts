import {GeofencePoint, PersonnelRecord, UserRole} from '../types';

export const SUPER_ADMIN_EMAIL = 'emsrmkl1669@gmail.com';
export const ORGANIZATION_NAME = 'มูลนิธิร่วมกุศลสมุทรปราการ';
export const APP_NAME = 'Smart-Time Pro';
export const APP_LOGO_PATH = '/assets/aistudio/____________________________2__67712683.png';
export const FOUNDATION_CSV_URL = '/assets/aistudio/___________________16978dc7.csv';

export const OFFICIAL_GEOFENCES: GeofencePoint[] = [
  {
    code: 'LOC-BUALUANG-HQ',
    name: 'ศูนย์วิทยุบัวหลวง',
    latitude: 13.5781067,
    longitude: 100.594069,
    radiusMeters: 200,
    isActive: true,
  },
  {
    code: 'LOC-KONGPHO',
    name: 'จุดโค้งโพธิ์',
    latitude: 13.5753313,
    longitude: 100.6046009,
    radiusMeters: 200,
    isActive: true,
  },
  {
    code: 'LOC-SOMDET-YA',
    name: 'จุดสวนสมเด็จย่า',
    latitude: 13.555676,
    longitude: 100.6133544,
    radiusMeters: 200,
    isActive: true,
  },
  {
    code: 'LOC-HOSP-BANGPU',
    name: 'โรงพยาบาลเมืองสมุทรบางปู',
    latitude: 13.5258977,
    longitude: 100.6391778,
    radiusMeters: 200,
    isActive: true,
  },
  {
    code: 'LOC-PTT-PRAEKSA',
    name: 'ปตท.แพรกษา',
    latitude: 13.5676663,
    longitude: 100.6629486,
    radiusMeters: 200,
    isActive: true,
  },
];

interface RawCsvRow {
  fullname: string;
  code: string;
  department: string;
  phone: string;
  roleRaw: string;
}

const RAW_CSV_PERSONNEL: RawCsvRow[] = [
  {fullname: 'นางสาวศาตพร ภูมิโคกรักษ์', code: '1', department: 'ผู้จัดการมูลนิธิร่วมกุศลสมุทรปราการ', phone: '082-2242932', roleRaw: 'Admin'},
  {fullname: 'นายกริชพิพัฒน์ สลับทอง', code: '3', department: 'เจ้าหน้าที่สังคมสงเคราะห์/ธุรการ', phone: '094-7810499', roleRaw: 'Super Admin'},
  {fullname: 'นางสาวอลีนา กล่ำแสง', code: '4', department: 'เจ้าหน้าที่ฝ่ายสโตร์/ธุรการ', phone: '091-7126204', roleRaw: 'Admin'},
  {fullname: 'นางบัญทิตตา เตชอมรเลิศ', code: '5', department: 'เจ้าหน้าที่ฝ่ายรับบริจาค', phone: '085-1277053', roleRaw: ''},
  {fullname: 'นางสาวเหมือนฤทัย มนัสน้อม', code: '6', department: 'เจ้าหน้าที่ฝ่ายรับบริจาค', phone: '098-2670851', roleRaw: ''},
  {fullname: 'นางชญานิษฐ์ หังสวนัส', code: '7', department: 'เจ้าหน้าที่บัญชี/ธุรการ', phone: '099-4497325', roleRaw: ''},
  {fullname: 'นายสาคร เขจรลาภ', code: '1', department: 'ผู้ช่วยจัดการ-ฝ่ายกู้ชีพ กู้ภัย', phone: '089-5068299', roleRaw: ''},
  {fullname: 'นายสุรชัย สุดามา', code: '003-403', department: 'หัวหน้าชุดปฏิบัติการ งานกู้ชีพ-กู้ภัย 403', phone: '092-2731889', roleRaw: ''},
  {fullname: 'นายประเสริฐ เหล่ายนขาม', code: '004-401', department: 'เจ้าหน้าที่ห้องวิทยุ 1', phone: '086-9750263', roleRaw: ''},
  {fullname: 'นายวุฒิชัย ไชยดรุณ์', code: '006-402', department: 'หัวหน้าชุดปฏิบัติการ งานกู้ชีพ-กู้ภัย 402', phone: '099-3855474', roleRaw: ''},
  {fullname: 'นายนราพงษ์ สุขมาก', code: '402', department: 'เจ้าหน้าที่กู้ภัย 402', phone: '092-7670711', roleRaw: ''},
  {fullname: 'นายกฤษฎา ชัยสุวรรณ์', code: '005-404', department: 'หัวหน้าชุดบรรเทาฯ กู้ชีพ-กู้ภัย 404', phone: '063-4016244', roleRaw: ''},
  {fullname: 'นายสุทธิพงศ์ สังขะโพธิ', code: '404', department: 'เจ้าหน้าที่กู้ภัย 401', phone: '093-4896148', roleRaw: ''},
  {fullname: 'นายสิทธิศักดิ์ หมู่เพชร', code: '007-405', department: 'ผู้ช่วยหัวหน้าชุดปฏิบัติการ งานกู้ชีพ-กู้ภัย 405', phone: '097-0792942', roleRaw: ''},
  {fullname: 'นายธนกร วานิชสุจิต', code: '405', department: 'เจ้าหน้าที่กู้ภัย 405', phone: '084-2281981', roleRaw: ''},
  {fullname: 'นายอนันต์ ทองชำนาญ', code: '403', department: 'เจ้าหน้าที่กู้ภัย 403', phone: '081-8148483', roleRaw: ''},
  {fullname: 'นายสามารถ ทองพงษ์พันธิ์', code: '401', department: 'เจ้าหน้าที่กู้ภัย 401', phone: '088-4970326', roleRaw: ''},
  {fullname: 'นางสาวพิศมัย กมลโภชน์', code: '7', department: 'แม่บ้าน', phone: '094-6450214', roleRaw: ''},
  {fullname: 'นางสาวกนกวรรณ สุพลวงษ์', code: '6', department: 'แม่บ้าน', phone: '062-3809778', roleRaw: ''},
  {fullname: 'นายบุญมี พูนเพิ่มคล้าย', code: '8', department: 'เจ้าหน้าที่รักษาความปลอดภัย', phone: '062-2435967', roleRaw: ''},
  {fullname: 'นายยงยศ อินทบาล', code: '9', department: 'เจ้าหน้าที่รักษาความปลอดภัย', phone: '092-9978128', roleRaw: ''},
  {fullname: 'นายสุรพล ยนต์พล', code: '400', department: 'เจ้าหน้าที่ขับรถบริการ 400', phone: '064-4874811', roleRaw: ''},
  {fullname: 'นายชยานันท์ ปิดตานัง', code: '', department: 'เจ้าหน้าที่กู้ภัย 404', phone: '097-9491425', roleRaw: ''},
  {fullname: 'นายณรงค์ศักดิ์ สัตตบรรณ', code: '302', department: 'อาสากู้ชีพ-กู้ภัย 302', phone: '062-4082612', roleRaw: ''},
  {fullname: 'นายสาโรจน์ เพ็งนารีย์', code: '303', department: 'อาสากู้ชีพ-กู้ภัย 303', phone: '095-6282977', roleRaw: ''},
  {fullname: 'นายธิติ สงวนสุข', code: '304', department: 'อาสากู้ชีพ-กู้ภัย 304', phone: '083-2416928', roleRaw: ''},
  {fullname: 'นายจิรายุ ศิริมา', code: '305', department: 'อาสากู้ชีพ-กู้ภัย 305', phone: '098-9379093', roleRaw: ''},
  {fullname: 'นายธรรมชาติ อุบลวรกุล', code: '306', department: 'อาสากู้ชีพ-กู้ภัย 306', phone: '081-8471662', roleRaw: ''},
  {fullname: 'นางสาวอัจฉริยา รื่นสดงาม', code: '308', department: 'อาสากู้ชีพ-กู้ภัย 308', phone: '063-1539866', roleRaw: ''},
  {fullname: 'นางสาวปาริชาต สิทธิกูล', code: '310', department: 'อาสากู้ชีพ-กู้ภัย 310', phone: '082-6341974', roleRaw: ''},
  {fullname: 'นายนันทพงศ์ ถิรคุณานนท์', code: '311', department: 'อาสากู้ชีพ-กู้ภัย 311', phone: '063-7956586', roleRaw: ''},
  {fullname: 'นางสาวปิยธิดา จันทะขิน', code: '312', department: 'อาสากู้ชีพ-กู้ภัย 312', phone: '083-2202441', roleRaw: ''},
  {fullname: 'นายทรงกรต ป้อมคำ', code: '313', department: 'อาสากู้ชีพ-กู้ภัย 313', phone: '095-9563471', roleRaw: ''},
  {fullname: 'นายภาณุวัฒน์ เหลืองตระกูล', code: '314', department: 'อาสากู้ชีพ-กู้ภัย 314', phone: '099-9818908', roleRaw: ''},
  {fullname: 'นายทรงวุฒิ กล่อมเกลี้ยง', code: '315', department: 'อาสากู้ชีพ-กู้ภัย 315', phone: '087-0477942', roleRaw: ''},
  {fullname: 'นายวรวุฒิ เอี่ยมสำอางค์', code: '316', department: 'อาสากู้ชีพ-กู้ภัย 316', phone: '061-4420356', roleRaw: ''},
  {fullname: 'นายพงษ์พิพัฒน์ เพ็งนารีย์', code: '317', department: 'อาสากู้ชีพ-กู้ภัย 317', phone: '099-4376912', roleRaw: ''},
  {fullname: 'นายพจนารถ ธัญธนาพงศ์', code: '318', department: 'อาสากู้ชีพ-กู้ภัย 318', phone: '086-3659202', roleRaw: ''},
  {fullname: 'นายมณเทียร ยืนนาน', code: '319', department: 'อาสากู้ชีพ-กู้ภัย 319', phone: '086-0914586', roleRaw: ''},
  {fullname: 'นายอดิศร มหันทะรัต', code: '320', department: 'อาสากู้ชีพ-กู้ภัย 320', phone: '082-0835965', roleRaw: ''},
  {fullname: 'นายกฤษดา ศรีหามล', code: '321', department: 'อาสากู้ชีพ-กู้ภัย 321', phone: '090-3307413', roleRaw: ''},
  {fullname: 'นายสำนาญ แย้มไสว', code: '322', department: 'อาสากู้ชีพ-กู้ภัย 322', phone: '088-6544529', roleRaw: ''},
  {fullname: 'นายชัชวาล วิสุทธิประภา', code: '323', department: 'อาสากู้ชีพ-กู้ภัย 323', phone: '062-9287970', roleRaw: ''},
  {fullname: 'นายศักดิ์ศรี อินธิสาร', code: '324', department: 'อาสากู้ชีพ-กู้ภัย 324', phone: '090-9256811', roleRaw: ''},
  {fullname: 'นายอัศวิน แหวนตราพันธ์', code: '325', department: 'อาสากู้ชีพ-กู้ภัย 325', phone: '083-8420220', roleRaw: ''},
  {fullname: 'นายวรพล ทรัพย์สอน', code: '326', department: 'อาสากู้ชีพ-กู้ภัย 326', phone: '094-0264730', roleRaw: ''},
  {fullname: 'นายธีระเดช ชูรา', code: '327', department: 'อาสากู้ชีพ-กู้ภัย 327', phone: '086-5471636', roleRaw: ''},
  {fullname: 'นางพัชรินทร์ เพ็งนารีย์', code: '328', department: 'อาสากู้ชีพ-กู้ภัย 328', phone: '061-7633611', roleRaw: ''},
  {fullname: 'นายวัชรินทร์ ฉันทนิยมพร', code: '330', department: 'อาสากู้ชีพ-กู้ภัย 330', phone: '083-4755032', roleRaw: ''},
  {fullname: 'นายธนโชติ พรมสุข', code: '331', department: 'อาสากู้ชีพ-กู้ภัย 331', phone: '092-7372736', roleRaw: ''},
  {fullname: 'นายสุวรรณภูมิ กะรัตน์', code: '332', department: 'อาสากู้ชีพ-กู้ภัย 332', phone: '064-5432726', roleRaw: ''},
  {fullname: 'นายกิติภณ ชื่นชม', code: '333', department: 'อาสากู้ชีพ-กู้ภัย 333', phone: '093-7570627', roleRaw: ''},
  {fullname: 'นายฐิติศักดิ์ มาลาศรี', code: '334', department: 'อาสากู้ชีพ-กู้ภัย 334', phone: '062-5682289', roleRaw: ''},
  {fullname: 'นายตฤณ ห้วยหงษ์ทอง', code: '335', department: 'อาสากู้ชีพ-กู้ภัย 335', phone: '098-2946445', roleRaw: ''},
  {fullname: 'นายสมเจตน์ สำราญสุข', code: '336', department: 'อาสากู้ชีพ-กู้ภัย 336', phone: '083-1206744', roleRaw: ''},
  {fullname: 'นายขวัญชัย พลับแดง', code: '337', department: 'อาสากู้ชีพ-กู้ภัย 337', phone: '098-8279953', roleRaw: ''},
  {fullname: 'นายจิระ พลูสวน', code: '338', department: 'อาสากู้ชีพ-กู้ภัย 338', phone: '082-4075827', roleRaw: ''},
];

function inferRole(row: RawCsvRow): UserRole {
  const r = row.roleRaw.trim().toLowerCase();
  if (r === 'super admin') return 'super_admin';
  if (r === 'admin') return 'admin';
  if (row.department.includes('อาสา')) return 'volunteer';
  return 'employee';
}

function normalizePhone(raw: string): string {
  const digitsOnly = raw.replace(/\D/g, '');
  if (digitsOnly.length === 9 && /^[689]/.test(digitsOnly)) {
    return `0${digitsOnly.slice(0, 2)}-${digitsOnly.slice(2)}`;
  }
  if (digitsOnly.length === 10 && digitsOnly.startsWith('0')) {
    return `${digitsOnly.slice(0, 3)}-${digitsOnly.slice(3)}`;
  }
  return raw.replace(/\s+/g, ' ').trim();
}

export const INITIAL_FOUNDATION_PERSONNEL: Omit<PersonnelRecord, 'createdAt' | 'updatedAt'>[] =
  RAW_CSV_PERSONNEL.map((row, index) => {
    const num = String(index + 1).padStart(3, '0');
    const role = inferRole(row);
    const username =
      row.fullname === 'นายกริชพิพัฒน์ สลับทอง'
        ? 'admin'
        : row.code
          ? `staff_${row.code.replace(/[^a-zA-Z0-9]/g, '')}`
          : `staff_${num}`;

    return {
      id: `staff_${num}`,
      code: row.code,
      fullname: row.fullname,
      username,
      role,
      department: row.department,
      phone: row.phone,
      status: 'active',
      ...(row.fullname === 'นายกริชพิพัฒน์ สลับทอง' ? {linkedEmail: SUPER_ADMIN_EMAIL} : {}),
    };
  });

export function parseCsvPersonnel(
  csvText: string,
  options?: {deterministicIds?: boolean}
): Omit<PersonnelRecord, 'createdAt' | 'updatedAt'>[] {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const results: Omit<PersonnelRecord, 'createdAt' | 'updatedAt'>[] = [];
  const batchTag = Date.now().toString(36);

  lines.forEach((line) => {
    const cols: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        cols.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cols.push(current.trim());

    const fullname = (cols[0] || '').replace(/\s+/g, ' ').trim();
    if (!fullname || fullname === 'ชื่อ-สกุล' || fullname === 'fullname') return;

    const department =
      (cols[2] || '')
        .replace(/\s+/g, ' ')
        .replace(/^ผู้จัดการผู้จัดการ/, 'ผู้จัดการ')
        .trim() || 'เจ้าหน้าที่มูลนิธิ';
    const rawCode = (cols[1] || '').trim();
    const trailingUnitMatch = department.match(/\b(\d{3})\b$/);
    const code = rawCode || (trailingUnitMatch ? trailingUnitMatch[1] : '');
    const phone = normalizePhone(cols[3] || '');
    const col4 = (cols[4] || '').trim();
    const col5 = (cols[5] || '').trim();
    const col6 = (cols[6] || '').trim();
    const emailCandidate = [col4, col5, col6].find((v) => v.includes('@')) || '';
    const roleCol = `${col5} ${col4}`.trim().toLowerCase();

    let role: UserRole = 'employee';
    if (roleCol.includes('super')) role = 'super_admin';
    else if (roleCol.includes('admin')) role = 'admin';
    else if (department.includes('อาสา') || roleCol.includes('volunteer')) role = 'volunteer';

    const seqNum = String(results.length + 1).padStart(3, '0');
    const isBootstrapAdmin = fullname === 'นายกริชพิพัฒน์ สลับทอง';
    const cleanCode = code.replace(/[^a-zA-Z0-9_-]/g, '');
    const linkedEmail = isBootstrapAdmin
      ? SUPER_ADMIN_EMAIL.toLowerCase()
      : emailCandidate
        ? emailCandidate.toLowerCase().slice(0, 160)
        : undefined;

    results.push({
      id: options?.deterministicIds ? `staff_${seqNum}` : `csv_${batchTag}_${seqNum}`,
      code: code.slice(0, 32),
      fullname: fullname.slice(0, 120),
      username: (isBootstrapAdmin
        ? 'admin'
        : cleanCode
          ? `staff_${cleanCode}`
          : `staff_${seqNum}`
      ).slice(0, 64),
      role,
      department: department.slice(0, 140),
      phone: phone.slice(0, 32),
      status: 'active',
      ...(linkedEmail ? {linkedEmail} : {}),
    });
  });

  return results;
}

export function roleLabelThai(role: UserRole): string {
  switch (role) {
    case 'super_admin':
      return 'Super Admin (ผู้ดูแลระบบหลัก)';
    case 'admin':
      return 'Admin (ผู้ดูแลระบบ)';
    case 'employee':
      return 'Employee (พนักงาน/เจ้าหน้าที่)';
    case 'volunteer':
      return 'Volunteer (อาสาสมัคร)';
  }
}
