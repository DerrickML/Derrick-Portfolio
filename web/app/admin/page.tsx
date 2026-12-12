import Studio from './studio';
import './studio.css';

export const metadata = { title: 'Portfolio Studio', robots: { index: false, follow: false } };

export default function Admin() {
  return (
    <div className="studio">
      <Studio />
    </div>
  );
}
