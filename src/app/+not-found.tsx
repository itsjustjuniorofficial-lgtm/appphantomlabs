import { Redirect } from 'expo-router';

/** Pages from before groups (habits, gym, community…), and typos: open the app instead of an error. */
export default function NotFound() {
  return <Redirect href="/" />;
}
