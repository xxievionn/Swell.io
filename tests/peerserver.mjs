// local matchmaking server for testing the downloaded game's direct connections
import {PeerServer} from 'peer';
PeerServer({port: 9123, host: '127.0.0.1', path: '/p'}, () => console.log('up'));
