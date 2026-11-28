import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const dict = {
  vi: {
    appName: 'Sàng lọc tiền đình', login: 'Đăng nhập', register: 'Đăng ký', logout: 'Đăng xuất',
    email: 'Email', password: 'Mật khẩu', fullName: 'Họ tên', forgot: 'Quên mật khẩu?',
    noAccount: 'Chưa có tài khoản? Đăng ký', haveAccount: 'Đã có tài khoản? Đăng nhập',
    otp: 'Mã OTP (6 số)', verify: 'Xác nhận', resend: 'Gửi lại mã', sendCode: 'Gửi mã',
    newPassword: 'Mật khẩu mới', resetPw: 'Đặt lại mật khẩu', back: 'Quay lại',
    fillAll: 'Vui lòng điền đầy đủ thông tin!', verifyHint: 'Nhập mã OTP đã gửi tới email',
    verifiedOk: 'Xác thực thành công, hãy đăng nhập.', resetOk: 'Đặt lại mật khẩu thành công!',
    codeSent: 'Đã gửi mã, kiểm tra email.', error: 'Lỗi', netError: 'Không kết nối được server!',
    locked: 'Phiên đã khóa', lockedHint: 'Đã quá 15 phút không hoạt động.', unlock: 'Mở khóa',
    usePassword: 'Đăng nhập lại bằng mật khẩu', welcome: 'Xin chào', language: 'Ngôn ngữ',
    next: 'Tiếp', start: 'Bắt đầu', skip: 'Bỏ qua', tutorial: 'Xem hướng dẫn',
    tut1t: 'Cầm điện thoại', tut1: 'Đặt điện thoại cách mắt bệnh nhân khoảng 30-40 cm, giữ cố định, màn hình ngang tầm mắt.',
    tut2t: 'Ánh sáng', tut2: 'Dùng ánh sáng phòng khám bình thường, tránh ngược sáng. Bệnh nhân giữ đầu yên.',
    tut3t: 'Hướng dẫn bệnh nhân', tut3: 'Chỉ dùng mắt nhìn theo điểm trên màn hình. Có thể tạm dừng hoặc hủy test bất cứ lúc nào.',
    comingSoon: 'Các bài test sẽ có ở chặng sau.',
    // bệnh nhân
    patients: 'Bệnh nhân', cameraTest: 'Kiểm tra camera', newPatient: 'Thêm bệnh nhân', editPatient: 'Sửa hồ sơ',
    name: 'Họ tên', dob: 'Ngày sinh (DD/MM/YYYY)', gender: 'Giới tính', male: 'Nam', female: 'Nữ', other: 'Khác',
    patientId: 'ID bệnh nhân (tùy chọn)', notes: 'Ghi chú lâm sàng', save: 'Lưu', cancel: 'Hủy',
    search: 'Tìm theo tên hoặc ID...', noPatients: 'Chưa có bệnh nhân nào.', noResults: 'Không tìm thấy.',
    trash: 'Thùng rác', trashEmpty: 'Thùng rác trống.', restore: 'Khôi phục', deleteForever: 'Xóa vĩnh viễn',
    delete: 'Xóa', edit: 'Sửa', deleteConfirm: 'Chuyển hồ sơ này vào thùng rác? Có thể khôi phục trong 30 ngày.',
    deleteForeverConfirm: 'Xóa vĩnh viễn hồ sơ này? Không thể khôi phục.',
    testHistory: 'Lịch sử test', noTests: 'Chưa có lần test nào (có từ chặng test).',
    daysLeft: 'ngày còn lại', invalidDate: 'Ngày sinh không hợp lệ. Dùng DD/MM/YYYY, ví dụ 25/03/1990.',
    nameRequired: 'Vui lòng nhập họ tên!', age: 'tuổi', created: 'Tạo lúc', anonymous: 'Test ẩn danh',
    anonymousInfo: 'Chế độ ẩn danh (FR-12) sẽ dùng khi có bài test ở chặng sau.', backList: 'Về danh sách',
    cameraHint: 'Cho phép camera nếu được hỏi. Nhìn thẳng vào điện thoại, thử liếc trái/phải bằng mắt.',
  },
  en: {
    appName: 'Vestibular Screening', login: 'Log in', register: 'Sign up', logout: 'Log out',
    email: 'Email', password: 'Password', fullName: 'Full name', forgot: 'Forgot password?',
    noAccount: 'No account? Sign up', haveAccount: 'Have an account? Log in',
    otp: 'OTP code (6 digits)', verify: 'Verify', resend: 'Resend code', sendCode: 'Send code',
    newPassword: 'New password', resetPw: 'Reset password', back: 'Back',
    fillAll: 'Please fill in all fields!', verifyHint: 'Enter the OTP sent to your email',
    verifiedOk: 'Verified. Please log in.', resetOk: 'Password reset successfully!',
    codeSent: 'Code sent, check your email.', error: 'Error', netError: 'Cannot reach server!',
    locked: 'Session locked', lockedHint: 'Inactive for more than 15 minutes.', unlock: 'Unlock',
    usePassword: 'Log in again with password', welcome: 'Hello', language: 'Language',
    next: 'Next', start: 'Start', skip: 'Skip', tutorial: 'View tutorial',
    tut1t: 'Hold the phone', tut1: 'Place the phone 30-40 cm from the patient, steady, screen at eye level.',
    tut2t: 'Lighting', tut2: 'Use normal clinic lighting and avoid backlight. Patient keeps the head still.',
    tut3t: 'Patient instructions', tut3: 'Follow the on-screen dot with the eyes only. You can pause or cancel any test at any time.',
    comingSoon: 'Tests come in the next stages.',
    patients: 'Patients', cameraTest: 'Camera check', newPatient: 'Add patient', editPatient: 'Edit record',
    name: 'Full name', dob: 'Date of birth (DD/MM/YYYY)', gender: 'Gender', male: 'Male', female: 'Female', other: 'Other',
    patientId: 'Patient ID (optional)', notes: 'Clinical notes', save: 'Save', cancel: 'Cancel',
    search: 'Search by name or ID...', noPatients: 'No patients yet.', noResults: 'No results.',
    trash: 'Trash', trashEmpty: 'Trash is empty.', restore: 'Restore', deleteForever: 'Delete forever',
    delete: 'Delete', edit: 'Edit', deleteConfirm: 'Move this record to trash? You can restore it within 30 days.',
    deleteForeverConfirm: 'Permanently delete this record? This cannot be undone.',
    testHistory: 'Test history', noTests: 'No tests yet (available from the test stage).',
    daysLeft: 'days left', invalidDate: 'Invalid date. Use DD/MM/YYYY, e.g. 25/03/1990.',
    nameRequired: 'Please enter a name!', age: 'y/o', created: 'Created', anonymous: 'Anonymous test',
    anonymousInfo: 'Anonymous mode (FR-12) will be used once tests are available.', backList: 'Back to list',
    cameraHint: 'Allow the camera if asked. Look straight at the phone and try moving your eyes left/right.',
  },
};

const Ctx = createContext({ lang: 'vi', setLang: () => {}, t: (k) => k });

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState('vi');
  useEffect(() => {
    AsyncStorage.getItem('lang').then((v) => v && dict[v] && setLangState(v)).catch(() => {});
  }, []);
  const setLang = (l) => { setLangState(l); AsyncStorage.setItem('lang', l).catch(() => {}); };
  const t = (k) => (dict[lang] && dict[lang][k]) || k;
  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);