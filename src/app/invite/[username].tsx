import { Redirect } from 'expo-router';

/** Old invite links, from before groups: they open the app. */
export default function OldInvite() {
  return <Redirect href="/" />;
}
