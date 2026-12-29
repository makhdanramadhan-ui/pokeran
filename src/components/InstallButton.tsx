import { promptInstall, useInstallState } from '../install.ts';
import { DialogButton } from './DialogButton.tsx';
import { Icon } from './Icon.tsx';

const LABEL = 'Download aplikasi';

export function InstallButton() {
  const state = useInstallState();
  if (state === 'installed') return null;

  const content = (
    <>
      <Icon name="download" />
      {LABEL}
    </>
  );
  if (state === 'promptable') {
    return (
      <button type="button" className="button" onClick={promptInstall}>
        {content}
      </button>
    );
  }
  return (
    <DialogButton className="button" label={LABEL} title="Pasang Pokeran Yuk!" trigger={content}>
      <h3>iPhone atau iPad</h3>
      <p>Buka lewat Safari, ketuk tombol Bagikan, lalu pilih "Tambah ke Layar Utama".</p>
      <h3>Android</h3>
      <p>Buka lewat Chrome, ketuk menu titik tiga, lalu pilih "Instal aplikasi".</p>
      <h3>Laptop</h3>
      <p>Buka lewat Chrome atau Edge, lalu klik ikon instal di ujung kanan kolom alamat.</p>
    </DialogButton>
  );
}
