import React, { useEffect, useRef, useState } from 'react';
import { Button, Card, Space, message, Spin } from 'antd';
import { PlayCircleOutlined, StopOutlined, WifiOutlined } from '@ant-design/icons';
import { useSignalR } from '../../contexts/SignalRContext';

interface WebRTCStreamProps {
  attemptId: number;
}

const WebRTCStream: React.FC<WebRTCStreamProps> = ({ attemptId }) => {
  const { connection, isConnected } = useSignalR();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [connectionState, setConnectionState] = useState<string>('disconnected');
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);

  // STUN servers configuration
  const rtcConfiguration: RTCConfiguration = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' }
    ]
  };

  // Cleanup function
  const cleanup = () => {
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setConnectionState('disconnected');
  };

  useEffect(() => {
    if (!connection || !isConnected) return;

    // Handle ScreenFrame from client (fallback mode - frames sent via SignalR)
    const handleScreenFrame = (payload: { 
      attemptId: number; 
      frameData: string; 
      frameIndex: number; 
      timestamp: string 
    }) => {
      if (payload.attemptId !== attemptId || !videoRef.current) return;

      try {
        // Convert base64 to image URL
        const imageUrl = `data:image/jpeg;base64,${payload.frameData}`;
        
        // Update video element src (fallback mode - display as image sequence)
        if (videoRef.current) {
          // Create img element to load image, then draw to canvas/video
          const img = new Image();
          img.onload = () => {
            if (videoRef.current) {
              // Use canvas to display frames
              const canvas = document.createElement('canvas');
              canvas.width = img.width;
              canvas.height = img.height;
              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.drawImage(img, 0, 0);
                
                // Convert canvas to blob and set as video source
                canvas.toBlob((blob) => {
                  if (blob && videoRef.current) {
                    const url = URL.createObjectURL(blob);
                    videoRef.current.src = url;
                    // Clean up previous URL
                    if (videoRef.current.dataset.prevUrl) {
                      URL.revokeObjectURL(videoRef.current.dataset.prevUrl);
                    }
                    videoRef.current.dataset.prevUrl = url;
                  }
                }, 'image/jpeg');
              }
            }
          };
          img.src = imageUrl;
          
          setConnectionState('connected');
        }
      } catch (error) {
        console.error('Error displaying frame:', error);
      }
    };

    // Handle WebRTC Offer from client
    const handleOffer = async (payload: { attemptId: number; offer: string }) => {
      if (payload.attemptId !== attemptId) return;

      try {
        const offerData = JSON.parse(payload.offer);
        
        // Create new peer connection
        const pc = new RTCPeerConnection(rtcConfiguration);
        peerConnectionRef.current = pc;

        // Handle incoming video track
        pc.ontrack = (event) => {
          console.log('Received track:', event.track.kind);
          if (videoRef.current && event.streams[0]) {
            videoRef.current.srcObject = event.streams[0];
            message.success('Đã nhận stream màn hình');
            setConnectionState('connected');
          }
        };

        // Handle ICE candidates from client
        pc.onicecandidate = async (event) => {
          if (event.candidate && connection) {
            try {
              const candidateJson = JSON.stringify({
                candidate: event.candidate.candidate,
                sdpMid: event.candidate.sdpMid,
                sdpMLineIndex: event.candidate.sdpMLineIndex
              });
              await connection.invoke('SendWebRTCIceCandidate', attemptId, candidateJson, 'admin');
            } catch (error) {
              console.error('Error sending ICE candidate:', error);
            }
          }
        };

        // Monitor connection state
        pc.onconnectionstatechange = () => {
          const state = pc.connectionState;
          setConnectionState(state);
          console.log('WebRTC connection state:', state);
          
          if (state === 'failed' || state === 'disconnected') {
            message.warning('Mất kết nối stream');
          } else if (state === 'connected') {
            message.success('Đã kết nối stream thành công');
          }
        };

        pc.oniceconnectionstatechange = () => {
          console.log('ICE connection state:', pc.iceConnectionState);
        };

        // Set remote description (offer from client)
        await pc.setRemoteDescription(new RTCSessionDescription({
          type: offerData.type as RTCSdpType,
          sdp: offerData.sdp
        }));

        // Create and set local description (answer)
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        // Send answer to server
        const answerJson = JSON.stringify({
          type: answer.type,
          sdp: answer.sdp
        });
        
        await connection.invoke('SendWebRTCAnswer', attemptId, answerJson);
        console.log('Answer sent to server');

      } catch (error) {
        console.error('Error handling offer:', error);
        message.error('Lỗi khi xử lý WebRTC offer: ' + (error as Error).message);
        cleanup();
      }
    };

    // Handle ICE candidates from client
    const handleIceCandidate = async (payload: { attemptId: number; candidate: string }) => {
      if (payload.attemptId !== attemptId || !peerConnectionRef.current) return;

      try {
        const candidateData = JSON.parse(payload.candidate);
        await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate({
          candidate: candidateData.candidate,
          sdpMid: candidateData.sdpMid || null,
          sdpMLineIndex: candidateData.sdpMLineIndex
        }));
        console.log('ICE candidate added');
      } catch (error) {
        console.error('Error adding ICE candidate:', error);
      }
    };

    // Register event handlers
    connection.on('WebRTCOffer', handleOffer);
    connection.on('WebRTCIceCandidate', handleIceCandidate);
    connection.on('ScreenFrame', handleScreenFrame); // Fallback mode

    // Cleanup on unmount
    return () => {
      connection.off('WebRTCOffer', handleOffer);
      connection.off('WebRTCIceCandidate', handleIceCandidate);
      connection.off('ScreenFrame', handleScreenFrame);
      cleanup();
    };
  }, [connection, isConnected, attemptId]);

  const handleStartStream = async () => {
    if (!connection || !isConnected) {
      message.warning('SignalR chưa sẵn sàng, vui lòng thử lại sau');
      return;
    }

    try {
      setIsStreaming(true);
      setConnectionState('connecting');
      await connection.invoke('StartWebRTCStream', attemptId);
      message.success('Đã gửi yêu cầu bắt đầu stream');
    } catch (error) {
      console.error('Error starting stream:', error);
      message.error('Không thể bắt đầu stream: ' + (error as Error).message);
      setIsStreaming(false);
      setConnectionState('disconnected');
    }
  };

  const handleStopStream = async () => {
    if (!connection || !isConnected) return;

    try {
      await connection.invoke('StopWebRTCStream', attemptId);
      cleanup();
      setIsStreaming(false);
      message.success('Đã dừng stream');
    } catch (error) {
      console.error('Error stopping stream:', error);
      message.error('Không thể dừng stream');
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, []);

  const getConnectionStatusColor = () => {
    switch (connectionState) {
      case 'connected': return '#52c41a';
      case 'connecting': return '#1890ff';
      case 'disconnected': return '#999';
      case 'failed': return '#ff4d4f';
      default: return '#999';
    }
  };

  const getConnectionStatusText = () => {
    switch (connectionState) {
      case 'connected': return 'Đã kết nối';
      case 'connecting': return 'Đang kết nối...';
      case 'disconnected': return 'Chưa kết nối';
      case 'failed': return 'Kết nối thất bại';
      default: return connectionState;
    }
  };

  return (
    <Card title="Stream màn hình từ xa (WebRTC)">
      <Space direction="vertical" style={{ width: '100%' }} size="large">
        <Space>
          <Button
            type="primary"
            icon={<PlayCircleOutlined />}
            onClick={handleStartStream}
            disabled={isStreaming || !isConnected}
          >
            Bắt đầu stream
          </Button>
          <Button
            danger
            icon={<StopOutlined />}
            onClick={handleStopStream}
            disabled={!isStreaming}
          >
            Dừng stream
          </Button>
          <Space>
            <WifiOutlined style={{ color: getConnectionStatusColor() }} />
            <span style={{ color: getConnectionStatusColor() }}>
              {getConnectionStatusText()}
            </span>
          </Space>
        </Space>

        {isStreaming && (
          <div style={{ 
            border: '1px solid #ddd', 
            borderRadius: 4,
            overflow: 'hidden',
            backgroundColor: '#000',
            minHeight: '400px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative'
          }}>
            {connectionState === 'connecting' && (
              <div style={{ position: 'absolute', zIndex: 10 }}>
                <Spin size="large" tip="Đang kết nối..." />
              </div>
            )}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{
                width: '100%',
                maxHeight: '600px',
                display: 'block',
                opacity: connectionState === 'connected' ? 1 : 0.3
              }}
            />
            {connectionState === 'disconnected' && isStreaming && (
              <div style={{
                position: 'absolute',
                color: '#fff',
                textAlign: 'center'
              }}>
                <p>Đang chờ stream từ client...</p>
                <p style={{ fontSize: '12px', color: '#999' }}>
                  Đảm bảo client đã bật và kết nối
                </p>
              </div>
            )}
          </div>
        )}

        {!isStreaming && (
          <div style={{ 
            padding: '60px', 
            textAlign: 'center', 
            color: '#999',
            border: '1px dashed #ddd',
            borderRadius: 4,
            backgroundColor: '#fafafa'
          }}>
            <PlayCircleOutlined style={{ fontSize: '48px', marginBottom: '16px' }} />
            <p>Chưa có stream</p>
            <p style={{ fontSize: '12px' }}>
              Nhấn "Bắt đầu stream" để xem màn hình thí sinh từ xa
            </p>
          </div>
        )}
      </Space>
    </Card>
  );
};

export default WebRTCStream;

