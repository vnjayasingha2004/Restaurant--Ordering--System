// Ownership: Member 1 (project owner) — UI/UX.
//
// If the 3D room can't load or crashes, booking goes on with the floor plan.
import { Component, type ReactNode } from "react";

type Props = { onFail: () => void; children: ReactNode };

export class RoomBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFail();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
