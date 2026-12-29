import { Component } from 'react';

/** Last resort: a friendly page instead of a blank screen. */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidCatch(error) { console.error(error); }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="mx-auto max-w-lg p-8 text-center">
        <h1 className="text-3xl font-bold">Your tiger tripped over something</h1>
        <p className="mt-2">This page stopped working. Your progress is saved on the server.</p>
        <a href="/" className="mt-4 inline-block font-bold underline">Back to the main menu</a>
      </main>
    );
  }
}
