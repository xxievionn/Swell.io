import {Peer} from 'peerjs';

// PeerJS 1.5.5 closes all links to somebody by walking the very list that closing takes them out of, so it skips every second one. Those stay
// connected with nobody to answer them, and throw an error for each word that still comes in. (The list of lobbies opens several links to one
// lobby, a match only one.) So: walk a copy.
const inner = Peer.prototype as any;
inner._cleanupPeer = function (this: any, id: string) {
  for (const c of [...(this._connections.get(id) ?? [])]) c.close();
};

export {Peer};
