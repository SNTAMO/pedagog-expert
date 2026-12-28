import {permanentRedirect} from 'next/navigation';

// The catalog is the only public directory of education programs.
export default function ServicesIndex() {
  permanentRedirect('/programmy');
}
