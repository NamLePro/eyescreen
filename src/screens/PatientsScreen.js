import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, FlatList, Alert, ScrollView } from 'react-native';
import { useI18n } from '../i18n';
import * as store from '../patients';
import * as testStore from '../tests';
import Trend from '../Trend';
import ReplayScreen from './ReplayScreen';

const DAY = 24 * 60 * 60 * 1000;

const norm = (s) => {
  const str = String(s || '');
  try {
    return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase();
  } catch (e) {
    return str.toLowerCase();
  }
};

// Tự chèn dấu / khi gõ ngày sinh: 25 -> 25/ ; 2503 -> 25/03/ ; 25031990 -> 25/03/1990
function formatDob(text, prev) {
  const d = text.replace(/\D/g, '').slice(0, 8);
  const growing = text.length > (prev || '').length;
  if (d.length <= 2) return d + (d.length === 2 && growing ? '/' : '');
  if (d.length <= 4) return d.slice(0, 2) + '/' + d.slice(2) + (d.length === 4 && growing ? '/' : '');
  return d.slice(0, 2) + '/' + d.slice(2, 4) + '/' + d.slice(4);
}

function parseDob(s) {
  const v = (s || '').trim();
  if (!v) return { ok: true, value: '' };
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v);
  if (!m) return { ok: false };
  const d = +m[1], mo = +m[2], y = +m[3];
  const dt = new Date(y, mo - 1, d);
  const valid = dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
  if (!valid || y < 1900 || dt.getTime() > Date.now()) return { ok: false };
  const pad = (n) => String(n).padStart(2, '0');
  return { ok: true, value: `${pad(d)}/${pad(mo)}/${y}` };
}

function ageOf(dob) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dob || '');
  if (!m) return null;
  const now = new Date();
  let a = now.getFullYear() - +m[3];
  if (now.getMonth() + 1 < +m[2] || (now.getMonth() + 1 === +m[2] && now.getDate() < +m[1])) a -= 1;
  return a;
}

function testTitle(x) {
  if (x.type === 'anti') return `Anti-Saccade • ${x.correctPct}% đúng`;
  if (x.type === 'vsaccade') return `Saccade dọc • ${x.avgLatency} ms • ${x.accuracy}%`;
  if (x.type === 'okn') return `OKN • gain ${x.avgGain} • bất đối xứng ${x.asymmetry}%`;
  if (x.type === 'gaze') return `Gaze-Evoked • ${x.beatRate} nhịp/giây`;
  if (x.type === 'saccade') return `Saccade • ${x.avgLatency} ms • ${x.accuracy}%`;
  return `Smooth Pursuit • gain ${x.gain}`;
}

const Field = (props) => (
  <TextInput style={styles.input} placeholderTextColor="#999" {...props} />
);

function Btn({ label, onPress, color }) {
  return (
    <TouchableOpacity style={[styles.btn, color && { backgroundColor: color }]} onPress={onPress}>
      <Text style={styles.btnText}>{label}</Text>
    </TouchableOpacity>
  );
}

function FormView({ patient, onSave, onCancel }) {
  const { t } = useI18n();
  const [name, setName] = useState(patient ? patient.name : '');
  const [dob, setDob] = useState(patient ? patient.dob : '');
  const [gender, setGender] = useState(patient ? patient.gender : '');
  const [code, setCode] = useState(patient ? patient.patientCode : '');
  const [notes, setNotes] = useState(patient ? patient.notes : '');

  const submit = () => {
    if (!name.trim()) return Alert.alert(t('error'), t('nameRequired'));
    const d = parseDob(dob);
    if (!d.ok) return Alert.alert(t('error'), t('invalidDate'));
    onSave({ name: name.trim(), dob: d.value, gender, patientCode: code.trim(), notes: notes.trim() });
  };

  const genders = [['male', t('male')], ['female', t('female')], ['other', t('other')]];

  return (
    <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>{patient ? t('editPatient') : t('newPatient')}</Text>
      <Field placeholder={t('name')} value={name} onChangeText={setName} />
      <Field
        placeholder={t('dob')}
        value={dob}
        onChangeText={(v) => setDob(formatDob(v, dob))}
        keyboardType="number-pad"
        maxLength={10}
      />
      <Text style={styles.label}>{t('gender')}</Text>
      <View style={styles.chipRow}>
        {genders.map(([k, label]) => (
          <TouchableOpacity key={k} style={[styles.chip, gender === k && styles.chipOn]} onPress={() => setGender(gender === k ? '' : k)}>
            <Text style={[styles.chipText, gender === k && { color: '#fff' }]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Field placeholder={t('patientId')} value={code} onChangeText={setCode} autoCapitalize="none" />
      <Field placeholder={t('notes')} value={notes} onChangeText={setNotes} multiline style={[styles.input, { minHeight: 90 }]} />
      <Btn label={t('save')} onPress={submit} color="#34C759" />
      <TouchableOpacity onPress={onCancel} style={styles.linkBtn}><Text style={styles.link}>{t('cancel')}</Text></TouchableOpacity>
    </ScrollView>
  );
}

export default function PatientsScreen({ user, onBack, onStartTest }) {
  const { t } = useI18n();
  const uid = user && user.id ? user.id : 'unknown';
  const [patients, setPatients] = useState([]);
  const [mode, setMode] = useState('list'); // list | form | detail
  const [editing, setEditing] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [query, setQuery] = useState('');
  const [showTrash, setShowTrash] = useState(false);
  const [tests, setTests] = useState([]);
  const [replay, setReplay] = useState(null);

  useEffect(() => {
    if (selectedId) {
      testStore.loadTests(uid).then((l) => setTests(l.filter((x) => x.patientId === selectedId)));
    }
  }, [selectedId, mode]);

  const reload = async () => setPatients(await store.loadPatients(uid));
  useEffect(() => { reload(); }, []);

  const active = patients.filter((p) => !p.deletedAt);
  const trashed = patients.filter((p) => p.deletedAt);
  const q = norm(query.trim());
  const filtered = q ? active.filter((p) => norm(p.name).includes(q) || norm(p.patientCode).includes(q)) : active;
  const selected = patients.find((p) => p.id === selectedId);

  const handleSave = async (data) => {
    if (editing) {
      await store.updatePatient(uid, editing.id, data);
      setMode('detail');
    } else {
      const p = await store.addPatient(uid, data);
      setSelectedId(p.id);
      setMode('detail');
    }
    setEditing(null);
    reload();
  };

  const confirmDelete = (p) =>
    Alert.alert(t('delete'), t('deleteConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: async () => { await store.softDelete(uid, p.id); setMode('list'); reload(); } },
    ]);

  const confirmForever = (p) =>
    Alert.alert(t('deleteForever'), t('deleteForeverConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('deleteForever'), style: 'destructive', onPress: async () => { await store.hardDelete(uid, p.id); reload(); } },
    ]);

  // FR-30: phát lại chuyển động mắt
  if (replay) return <ReplayScreen test={replay} onBack={() => setReplay(null)} />;

  if (mode === 'form') {
    return <FormView patient={editing} onSave={handleSave} onCancel={() => { setEditing(null); setMode(selected && editing ? 'detail' : 'list'); }} />;
  }

  if (mode === 'detail' && selected) {
    const a = ageOf(selected.dob);
    const gl = { male: t('male'), female: t('female'), other: t('other') }[selected.gender] || '—';
    const rev = (arr) => arr.slice().reverse(); // cũ -> mới cho biểu đồ
    return (
      <ScrollView contentContainerStyle={styles.pad}>
        <Text style={styles.title}>{selected.name}</Text>
        <Text style={styles.row}>{t('dob')}: {selected.dob || '—'}{a !== null ? ` (${a} ${t('age')})` : ''}</Text>
        <Text style={styles.row}>{t('gender')}: {gl}</Text>
        <Text style={styles.row}>ID: {selected.patientCode || '—'}</Text>
        <Text style={styles.row}>{t('notes')}: {selected.notes || '—'}</Text>
        <Text style={styles.row}>{t('created')}: {new Date(selected.createdAt).toLocaleString()}</Text>

        <Text style={styles.section}>{t('testHistory')}</Text>
        {tests.length === 0 ? (
          <Text style={styles.muted}>{t('noTests')}</Text>
        ) : (
          <View>
            <Trend label="Pursuit gain" color="#007AFF" values={rev(tests.filter((x) => x.type === 'pursuit').map((x) => x.gain))} />
            <Trend label="Saccade latency" unit="ms" color="#FF9500" values={rev(tests.filter((x) => x.type === 'saccade').map((x) => x.avgLatency))} />
            <Trend label="Anti-Saccade % đúng" unit="%" color="#34C759" values={rev(tests.filter((x) => x.type === 'anti').map((x) => x.correctPct))} />
            {tests.map((x) => (
              <TouchableOpacity key={x.id} style={styles.card} onPress={() => setReplay(x)}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardName}>{testTitle(x)}</Text>
                  <Text style={styles.cardMeta}>
                    {new Date(x.createdAt).toLocaleString()} • {x.quality}{x.notes ? ' • ' + x.notes : ''}
                  </Text>
                </View>
                <Text style={styles.link}>▶</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <Btn label="▶ Làm test" onPress={() => onStartTest(selected)} color="#34C759" />
        <Btn label={t('edit')} onPress={() => { setEditing(selected); setMode('form'); }} />
        <Btn label={t('delete')} onPress={() => confirmDelete(selected)} color="#FF3B30" />
        <TouchableOpacity onPress={() => setMode('list')} style={styles.linkBtn}><Text style={styles.link}>{t('backList')}</Text></TouchableOpacity>
      </ScrollView>
    );
  }

  // Thùng rác
  if (showTrash) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>{t('trash')}</Text>
        <FlatList
          data={trashed}
          keyExtractor={(p) => p.id}
          ListEmptyComponent={<Text style={styles.muted}>{t('trashEmpty')}</Text>}
          renderItem={({ item }) => {
            const left = Math.max(0, Math.ceil((store.TRASH_DAYS * DAY - (Date.now() - item.deletedAt)) / DAY));
            return (
              <View style={styles.card}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardName}>{item.name}</Text>
                  <Text style={styles.cardMeta}>{left} {t('daysLeft')}</Text>
                </View>
                <TouchableOpacity onPress={async () => { await store.restorePatient(uid, item.id); reload(); }}>
                  <Text style={[styles.link, { marginRight: 14 }]}>{t('restore')}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => confirmForever(item)}>
                  <Text style={{ color: '#FF3B30', fontSize: 15 }}>{t('deleteForever')}</Text>
                </TouchableOpacity>
              </View>
            );
          }}
        />
        <TouchableOpacity onPress={() => setShowTrash(false)} style={styles.linkBtn}><Text style={styles.link}>{t('backList')}</Text></TouchableOpacity>
      </View>
    );
  }

  // Danh sách + tìm kiếm có gợi ý khi gõ (FR-08)
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t('patients')}</Text>
      <Field placeholder={t('search')} value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} />
      <View style={styles.topRow}>
        <TouchableOpacity style={[styles.btn, { flex: 1, marginRight: 8 }]} onPress={() => { setEditing(null); setMode('form'); }}>
          <Text style={styles.btnText}>＋ {t('newPatient')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, { backgroundColor: '#8E8E93' }]} onPress={() => setShowTrash(true)}>
          <Text style={styles.btnText}>🗑 {trashed.length}</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity onPress={() => onStartTest(null)} style={{ marginBottom: 8 }}>
        <Text style={styles.link}>👤 {t('anonymous')}</Text>
      </TouchableOpacity>

      <FlatList
        data={filtered}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Text style={styles.muted}>{q ? t('noResults') : t('noPatients')}</Text>}
        renderItem={({ item }) => {
          const a = ageOf(item.dob);
          return (
            <TouchableOpacity style={styles.card} onPress={() => { setSelectedId(item.id); setMode('detail'); }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardName}>{item.name}</Text>
                <Text style={styles.cardMeta}>
                  {item.patientCode ? `ID ${item.patientCode}` : '—'}{a !== null ? ` • ${a} ${t('age')}` : ''}
                </Text>
              </View>
              <Text style={styles.link}>›</Text>
            </TouchableOpacity>
          );
        }}
      />
      <TouchableOpacity onPress={onBack} style={styles.linkBtn}><Text style={styles.link}>{t('back')}</Text></TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, paddingTop: 60, backgroundColor: '#f5f5f5' },
  pad: { flexGrow: 1, padding: 20, paddingTop: 60, backgroundColor: '#f5f5f5' },
  title: { fontSize: 24, fontWeight: 'bold', textAlign: 'center', marginBottom: 16, color: '#222' },
  input: { backgroundColor: '#fff', padding: 14, borderRadius: 8, marginBottom: 12, borderWidth: 1, borderColor: '#ddd', fontSize: 17 },
  label: { fontSize: 14, color: '#555', marginBottom: 6 },
  chipRow: { flexDirection: 'row', marginBottom: 12 },
  chip: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 18, backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd', marginRight: 8 },
  chipOn: { backgroundColor: '#007AFF', borderColor: '#007AFF' },
  chipText: { fontSize: 15, color: '#333' },
  btn: { backgroundColor: '#007AFF', padding: 14, borderRadius: 8, alignItems: 'center', marginBottom: 10 },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  topRow: { flexDirection: 'row', alignItems: 'center' },
  linkBtn: { alignItems: 'center', paddingVertical: 12 },
  link: { color: '#007AFF', fontSize: 16 },
  row: { fontSize: 17, color: '#333', marginBottom: 8 },
  section: { fontSize: 18, fontWeight: 'bold', marginTop: 16, marginBottom: 6 },
  muted: { color: '#888', fontSize: 15, textAlign: 'center', marginVertical: 12 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 14, borderRadius: 8, marginBottom: 10, borderWidth: 1, borderColor: '#eee' },
  cardName: { fontSize: 17, fontWeight: 'bold', color: '#222' },
  cardMeta: { fontSize: 14, color: '#888', marginTop: 2 },
});