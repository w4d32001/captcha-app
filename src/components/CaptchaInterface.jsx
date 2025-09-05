import React, { useState, useEffect } from 'react';
import { 
  Eye, RefreshCw, BarChart3, Loader2, AlertCircle, CheckCircle, X, TrendingUp, 
  Target, Zap, Brain, BookOpen, Settings, Save, Edit3, Users, Clock
} from 'lucide-react';

const EnhancedCaptchaInterface = () => {
  const [captchas, setCaptchas] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedCaptcha, setSelectedCaptcha] = useState(null);
  const [analysisData, setAnalysisData] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [apiStatus, setApiStatus] = useState('checking');
  const [stats, setStats] = useState(null);
  
  const [learningStats, setLearningStats] = useState(null);
  const [feedbackMode, setFeedbackMode] = useState(false);
  const [userCorrections, setUserCorrections] = useState({});
  const [isRetraining, setIsRetraining] = useState(false);
  const [showLearningPanel, setShowLearningPanel] = useState(false);
  const [storageInfo, setStorageInfo] = useState(null);

  const API_BASE = 'http://localhost:5000/api';

  useEffect(() => {
    checkApiHealth();
    fetchLearningStats();
    fetchStorageInfo();
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      fetchLearningStats();
      if (learningStats && learningStats.is_training !== isRetraining) {
        setIsRetraining(learningStats.is_training);
      }
    }, 30000);
    
    return () => clearInterval(interval);
  }, [learningStats, isRetraining]);

  const checkApiHealth = async () => {
    try {
      const response = await fetch(`${API_BASE}/health`);
      const data = await response.json();
      setApiStatus(data.model_loaded ? 'ready' : 'model-error');
    } catch (error) {
      setApiStatus('offline');
      console.error('API health check failed:', error);
    }
  };

  const fetchLearningStats = async () => {
    try {
      const response = await fetch(`${API_BASE}/learning-stats`);
      const data = await response.json();
      if (data.success) {
        setLearningStats(data.stats);
        setIsRetraining(data.stats.is_training);
      }
    } catch (error) {
      console.error('Error fetching learning stats:', error);
    }
  };

  const fetchStorageInfo = async () => {
    try {
      const response = await fetch(`${API_BASE}/captcha-storage-info`);
      const data = await response.json();
      setStorageInfo(data);
    } catch (error) {
      console.error('Error fetching storage info:', error);
    }
  };

  const generateCaptchas = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/generate-captchas?count=12&digits=4`);
      const data = await response.json();
      
      if (data.success) {
        setCaptchas(data.captchas);
        await fetchStorageInfo(); 
      } else {
        alert('Error generando CAPTCHAs: ' + data.error);
      }
    } catch (error) {
      alert('Error conectando con la API: ' + error.message);
    }
    setLoading(false);
  };

  const runBatchAnalysis = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/batch-analyze`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          count: 10
        })
      });

      const data = await response.json();
      
      if (data.success) {
        setStats(data.statistics);
        alert(`Análisis completado!\nPrecisión promedio: ${(data.statistics.avg_accuracy * 100).toFixed(1)}%\nConfianza promedio: ${(data.statistics.avg_confidence * 100).toFixed(1)}%`);
        await fetchLearningStats();
      } else {
        alert('Error en análisis por lotes: ' + data.error);
      }
    } catch (error) {
      alert('Error en análisis: ' + error.message);
    }
    setLoading(false);
  };

  const analyzeCaptcha = async (captcha) => {
    setSelectedCaptcha(captcha);
    setShowModal(true);
    setAnalysisData(null);
    setFeedbackMode(false);
    setUserCorrections({});

    try {
      const response = await fetch(`${API_BASE}/analyze-captcha`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          captcha_id: captcha.id
        })
      });

      const data = await response.json();
      
      if (data.success) {
        setAnalysisData(data.analysis);
        
        await fetchLearningStats();
      } else {
        alert('Error analizando CAPTCHA: ' + data.error);
        setAnalysisData(null);
      }
    } catch (error) {
      alert('Error en análisis: ' + error.message);
      setAnalysisData(null);
    }
  };

  // Corrección manual del usuario
  const handleUserCorrection = async (digitIndex, correctedLabel) => {
    if (!analysisData) return;
    
    try {
      const response = await fetch(`${API_BASE}/submit-feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: analysisData.segmented_digits[digitIndex],
          true_label: correctedLabel,
          predicted_label: analysisData.predicted_digits[digitIndex],
          confidence: analysisData.confidences[digitIndex]
        })
      });
      
      const data = await response.json();
      if (data.success) {
        setUserCorrections(prev => ({
          ...prev,
          [digitIndex]: correctedLabel
        }));

        await fetchLearningStats();
        
        alert(`Corrección enviada! El modelo aprenderá de este error.\nPrecisión actual: ${(data.learning_stats.recent_accuracy * 100).toFixed(1)}%`);
      } else {
        alert('Error enviando corrección: ' + data.error);
      }
    } catch (error) {
      console.error('Error submitting correction:', error);
      alert('Error enviando corrección: ' + error.message);
    }
  };

  const triggerManualRetrain = async () => {
    try {
      setIsRetraining(true);
      const response = await fetch(`${API_BASE}/trigger-retrain`, {
        method: 'POST'
      });
      
      const data = await response.json();
      if (data.success) {
        alert('Reentrenamiento iniciado! El modelo se actualizará automáticamente.');
        
        const checkTraining = setInterval(async () => {
          await fetchLearningStats();
          if (learningStats && !learningStats.is_training) {
            clearInterval(checkTraining);
            setIsRetraining(false);
            alert('¡Reentrenamiento completado! El modelo ha sido actualizado.');
          }
        }, 5000);
        
        setTimeout(() => {
          clearInterval(checkTraining);
          setIsRetraining(false);
        }, 300000); 
      } else {
        alert('Error activando reentrenamiento: ' + data.message);
        setIsRetraining(false);
      }
    } catch (error) {
      console.error('Error triggering retrain:', error);
      alert('Error activando reentrenamiento: ' + error.message);
      setIsRetraining(false);
    }
  };

  const reAnalyzeCaptcha = async () => {
    if (selectedCaptcha) {
      setAnalysisData(null);
      await analyzeCaptcha(selectedCaptcha);
    }
  };

  const closeModal = () => {
    setShowModal(false);
    setSelectedCaptcha(null);
    setAnalysisData(null);
    setFeedbackMode(false);
    setUserCorrections({});
  };

  const getStatusIcon = () => {
    switch (apiStatus) {
      case 'ready':
        return <CheckCircle className="text-green-500" size={20} />;
      case 'model-error':
        return <AlertCircle className="text-orange-500" size={20} />;
      case 'offline':
        return <X className="text-red-500" size={20} />;
      default:
        return <Loader2 className="text-blue-500 animate-spin" size={20} />;
    }
  };

  const getStatusText = () => {
    switch (apiStatus) {
      case 'ready':
        return isRetraining ? 'Reentrenando modelo...' : 'API lista - Modelo cargado';
      case 'model-error':
        return 'API conectada - Error del modelo';
      case 'offline':
        return 'API desconectada';
      default:
        return 'Verificando API...';
    }
  };

  const getAccuracyColor = (accuracy) => {
    if (accuracy >= 0.9) return 'text-green-600';
    if (accuracy >= 0.7) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getConfidenceColor = (confidence) => {
    if (confidence >= 0.8) return 'bg-green-100 text-green-700';
    if (confidence >= 0.5) return 'bg-orange-100 text-orange-700';
    return 'bg-red-100 text-red-700';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-8">

          
          <div className="flex items-center justify-center gap-4 mt-4 flex-wrap">
            <div className="flex items-center gap-2 p-3 bg-white rounded-lg shadow-md">
              {getStatusIcon()}
              <span className="text-sm font-medium">{getStatusText()}</span>
            </div>
            
            <button
              onClick={() => setShowLearningPanel(!showLearningPanel)}
              className="flex items-center gap-2 p-3 bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 transition-colors"
            >
              <Brain size={20} />
              <span className="text-sm font-medium">Panel de Aprendizaje</span>
            </button>

            {storageInfo && (
              <div className="flex items-center gap-2 p-3 bg-blue-100 text-blue-700 rounded-lg">
                <Save size={20} />
                <span className="text-sm font-medium">
                  {storageInfo.total_stored} CAPTCHAs almacenados
                </span>
              </div>
            )}
          </div>
        </div>

        {showLearningPanel && learningStats && (
          <div className="mb-8 bg-white rounded-2xl shadow-lg p-6 border-2 border-purple-200">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                <Brain className="text-purple-600" />
                Sistema de Aprendizaje Continuo
              </h2>
              <button
                onClick={() => setShowLearningPanel(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={20} />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-gradient-to-br from-green-50 to-green-100 p-4 rounded-lg border border-green-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-green-700 font-medium">Precisión General</p>
                    <p className={`text-2xl font-bold ${getAccuracyColor(learningStats.overall_accuracy)}`}>
                      {(learningStats.overall_accuracy * 100).toFixed(1)}%
                    </p>
                  </div>
                  <Target className="text-green-600" size={24} />
                </div>
              </div>

              <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-4 rounded-lg border border-blue-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-blue-700 font-medium">Precisión Reciente</p>
                    <p className={`text-2xl font-bold ${getAccuracyColor(learningStats.recent_accuracy)}`}>
                      {(learningStats.recent_accuracy * 100).toFixed(1)}%
                    </p>
                  </div>
                  <TrendingUp className="text-blue-600" size={24} />
                </div>
              </div>

              <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-4 rounded-lg border border-purple-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-purple-700 font-medium">Ejemplos de Entrenamiento</p>
                    <p className="text-2xl font-bold text-purple-600">{learningStats.feedback_examples}</p>
                  </div>
                  <BookOpen className="text-purple-600" size={24} />
                </div>
              </div>

              <div className="bg-gradient-to-br from-orange-50 to-orange-100 p-4 rounded-lg border border-orange-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-orange-700 font-medium">Errores Detectados</p>
                    <p className="text-2xl font-bold text-orange-600">{learningStats.error_examples}</p>
                  </div>
                  <AlertCircle className="text-orange-600" size={24} />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 items-center">
              <button
                onClick={triggerManualRetrain}
                disabled={isRetraining || learningStats.error_examples < 10}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 
                         text-white rounded-lg hover:from-purple-700 hover:to-indigo-700 
                         disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {isRetraining ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : (
                  <RefreshCw size={16} />
                )}
                {isRetraining ? 'Reentrenando...' : 'Reentrenar Modelo'}
              </button>

              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Clock size={16} />
                Último entrenamiento: {new Date(learningStats.last_retrain).toLocaleString()}
              </div>

              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Settings size={16} />
                Umbral de confianza: {(learningStats.confidence_threshold * 100).toFixed(1)}%
              </div>

              {learningStats.error_examples >= learningStats.retrain_threshold && (
                <div className="flex items-center gap-2 px-3 py-2 bg-yellow-100 text-yellow-800 rounded-lg text-sm">
                  <AlertCircle size={16} />
                  Reentrenamiento automático pendiente
                </div>
              )}
            </div>

            {Object.keys(learningStats.error_patterns).length > 0 && (
              <div className="mt-6">
                <h3 className="text-lg font-semibold text-gray-700 mb-3">Patrones de Error Detectados</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {Object.entries(learningStats.error_patterns).map(([pattern, count]) => (
                    <div key={pattern} className="bg-red-50 p-3 rounded-lg border border-red-200">
                      <p className="text-sm font-medium text-red-800 capitalize">
                        {pattern.replace(/_/g, ' ')}
                      </p>
                      <p className="text-lg font-bold text-red-600">{count}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {stats && (
          <div className="mb-8">
            <h3 className="text-xl font-semibold text-gray-800 mb-4 text-center">
              Resultados del Último Análisis por Lotes
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white p-4 rounded-xl shadow-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-blue-100 text-sm">Precisión Promedio</p>
                    <p className="text-2xl font-bold">{(stats.avg_accuracy * 100).toFixed(1)}%</p>
                  </div>
                  <Target className="text-blue-200" size={24} />
                </div>
              </div>

              <div className="bg-gradient-to-r from-green-500 to-green-600 text-white p-4 rounded-xl shadow-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-green-100 text-sm">Máxima Precisión</p>
                    <p className="text-2xl font-bold">{(stats.max_accuracy * 100).toFixed(1)}%</p>
                  </div>
                  <TrendingUp className="text-green-200" size={24} />
                </div>
              </div>

              <div className="bg-gradient-to-r from-purple-500 to-purple-600 text-white p-4 rounded-xl shadow-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-purple-100 text-sm">Confianza Promedio</p>
                    <p className="text-2xl font-bold">{(stats.avg_confidence * 100).toFixed(1)}%</p>
                  </div>
                  <Zap className="text-purple-200" size={24} />
                </div>
              </div>

              <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white p-4 rounded-xl shadow-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-orange-100 text-sm">Tests Realizados</p>
                    <p className="text-2xl font-bold">{stats.total_tests}</p>
                  </div>
                  <BarChart3 className="text-orange-200" size={24} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Controles */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center mb-8">
          <button
            onClick={generateCaptchas}
            disabled={loading || apiStatus !== 'ready'}
            className="bg-gradient-to-r from-blue-500 to-purple-600 text-white px-8 py-3 rounded-lg 
                     hover:from-blue-600 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed
                     flex items-center gap-2 justify-center transition-all duration-200 transform hover:scale-105 shadow-lg"
          >
            {loading ? (
              <Loader2 className="animate-spin" size={20} />
            ) : (
              <RefreshCw size={20} />
            )}
            {loading ? 'Generando CAPTCHAs...' : 'Generar Nuevos CAPTCHAs'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-8">
          {captchas.map((captcha, index) => (
            <div
              key={captcha.id}
              className="bg-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 
                       border border-gray-200 overflow-hidden transform hover:scale-105"
            >
              <div className="p-4">
                <div className="text-center mb-3">
                  <span className="text-sm font-medium text-gray-500">
                    CAPTCHA #{index + 1}
                  </span>
                  <div className="text-xs text-gray-400">
                    ID: {captcha.id.substring(0, 8)}...
                  </div>
                </div>
                
                <div className="bg-gray-100 rounded-lg p-4 mb-4">
                  <img
                    src={`data:image/png;base64,${captcha.image}`}
                    alt={`CAPTCHA ${index + 1}`}
                    className="w-full h-auto"
                    style={{ imageRendering: 'pixelated' }}
                  />
                </div>

                <div className="text-center mb-4">
                  <div className="text-xs text-gray-500 mb-1">Dígitos reales:</div>
                  <div className="font-mono text-lg font-bold text-gray-800">
                    {captcha.true_digits.join('')}
                  </div>
                  <div className="text-xs text-gray-400 mt-1">
                    Creado: {new Date(captcha.created_at).toLocaleTimeString()}
                  </div>
                </div>

                <button
                  onClick={() => analyzeCaptcha(captcha)}
                  className="w-full bg-gradient-to-r from-green-500 to-emerald-600 text-white py-2 px-4 rounded-lg
                           hover:from-green-600 hover:to-emerald-700 transition-all duration-200
                           flex items-center justify-center gap-2 font-medium"
                >
                  <Eye size={16} />
                  Analizar con IA
                </button>
              </div>
            </div>
          ))}
        </div>

        {captchas.length === 0 && !loading && (
          <div className="text-center py-12">
            <div className="text-gray-400 mb-4">
              <BarChart3 size={64} className="mx-auto mb-4" />
              <p className="text-lg">No hay CAPTCHAs generados</p>
              <p className="text-sm">Haz clic en "Generar Nuevos CAPTCHAs" para comenzar</p>
              {storageInfo && storageInfo.total_stored > 0 && (
                <p className="text-sm text-blue-600 mt-2">
                  Hay {storageInfo.total_stored} CAPTCHAs almacenados en el servidor
                </p>
              )}
            </div>
          </div>
        )}

        {/* Modal de Análisis Mejorado */}
        {showModal && selectedCaptcha && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-white border-b border-gray-200 p-6 rounded-t-2xl z-10">
                <div className="flex justify-between items-center">
                  <h2 className="text-2xl font-bold text-gray-800">
                    Análisis Inteligente con IA
                  </h2>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setFeedbackMode(!feedbackMode)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                        feedbackMode 
                          ? 'bg-orange-100 text-orange-700 hover:bg-orange-200' 
                          : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                      }`}
                    >
                      <Edit3 size={16} />
                      {feedbackMode ? 'Salir de Corrección' : 'Corregir Errores'}
                    </button>
                    <button
                      onClick={closeModal}
                      className="text-gray-400 hover:text-gray-600 transition-colors"
                    >
                      <X size={24} />
                    </button>
                  </div>
                </div>
                <div className="mt-2 text-sm text-gray-500">
                  Analizando CAPTCHA: {selectedCaptcha.true_digits.join('')} (ID: {selectedCaptcha.id.substring(0, 8)}...)
                  {feedbackMode && (
                    <span className="ml-4 text-orange-600 font-medium">
                      Modo corrección activo - Haz clic en los dígitos para corregir
                    </span>
                  )}
                </div>
              </div>

              <div className="p-6">
                {!analysisData ? (
                  <div className="text-center py-12">
                    <Loader2 className="animate-spin mx-auto mb-4 text-blue-500" size={48} />
                    <p className="text-lg text-gray-600">Analizando con IA...</p>
                    <p className="text-sm text-gray-500">El sistema está aprendiendo de este ejemplo</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Imagen Original */}
                    <div className="text-center">
                      <h3 className="text-lg font-semibold mb-3 text-gray-700">CAPTCHA Original</h3>
                      <div className="bg-gray-100 rounded-lg p-4 inline-block">
                        <img
                          src={`data:image/png;base64,${analysisData.original_image}`}
                          alt="CAPTCHA original"
                          className="h-24"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      </div>
                    </div>

                    {/* Resultados */}
                    <div className="grid md:grid-cols-2 gap-6">
                      <div className="bg-blue-50 rounded-lg p-4">
                        <h4 className="font-semibold text-blue-800 mb-2">Dígitos Verdaderos</h4>
                        <div className="text-3xl font-mono font-bold text-blue-900">
                          {analysisData.true_digits.join('')}
                        </div>
                      </div>

                      <div className="bg-purple-50 rounded-lg p-4">
                        <h4 className="font-semibold text-purple-800 mb-2">Predicción del Modelo</h4>
                        <div className="text-3xl font-mono font-bold text-purple-900">
                          {analysisData.predicted_digits.map((digit, idx) => 
                            userCorrections[idx] !== undefined ? userCorrections[idx] : digit
                          ).join('')}
                        </div>
                      </div>
                    </div>

                    {/* Dígitos Segmentados con Corrección */}
                    <div>
                      <h3 className="text-lg font-semibold mb-4 text-gray-700">
                        Análisis por Dígito {feedbackMode && '(Haz clic para corregir)'}
                      </h3>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {analysisData.segmented_digits.map((digit, index) => (
                          <div 
                            key={index} 
                            className={`bg-gray-50 rounded-lg p-3 text-center border-2 transition-all ${
                              feedbackMode 
                                ? 'border-orange-300 hover:border-orange-500 cursor-pointer hover:bg-orange-50' 
                                : 'border-gray-200 hover:border-gray-300'
                            }`}
                            onClick={() => {
                              if (feedbackMode) {
                                const correctedLabel = prompt(`Corregir dígito en posición ${index + 1}. Dígito actual: ${analysisData.predicted_digits[index]}. Ingresa el dígito correcto (0-9):`, analysisData.true_digits[index]);
                                if (correctedLabel !== null && correctedLabel !== '' && /^[0-9]$/.test(correctedLabel)) {
                                  handleUserCorrection(index, parseInt(correctedLabel));
                                }
                              }
                            }}
                          >
                            <div className="bg-white rounded p-2 mb-3 shadow-inner">
                              <img
                                src={`data:image/png;base64,${digit}`}
                                alt={`Dígito ${index + 1}`}
                                className="w-16 h-16 mx-auto"
                                style={{ imageRendering: 'pixelated' }}
                              />
                            </div>
                            
                            <div className="space-y-1">
                              <div className="text-xs text-gray-500">Posición {index + 1}</div>
                              <div className="text-sm text-gray-600">
                                Real: <span className="font-bold">{analysisData.true_digits[index]}</span>
                              </div>
                              <div className={`text-sm font-bold ${
                                (userCorrections[index] !== undefined ? 
                                  analysisData.true_digits[index] === userCorrections[index] :
                                  analysisData.true_digits[index] === analysisData.predicted_digits[index]
                                ) ? 'text-green-600' : 'text-red-600'
                              }`}>
                                Pred: {userCorrections[index] !== undefined ? userCorrections[index] : analysisData.predicted_digits[index]}
                                {(userCorrections[index] !== undefined ? 
                                  analysisData.true_digits[index] === userCorrections[index] :
                                  analysisData.true_digits[index] === analysisData.predicted_digits[index]
                                ) ? ' ✓' : ' ✗'}
                              </div>
                              {userCorrections[index] !== undefined && (
                                <div className="text-xs text-orange-600 font-medium">
                                  Corregido por usuario
                                </div>
                              )}
                              <div className="text-xs text-gray-600 italic">
                                {analysisData.class_names[index]}
                              </div>
                              <div className={`text-xs font-medium px-2 py-1 rounded ${getConfidenceColor(analysisData.confidences[index])}`}>
                                {(analysisData.confidences[index] * 100).toFixed(1)}%
                              </div>
                              {feedbackMode && (
                                <div className="text-xs text-orange-600 mt-1">
                                  Clic para corregir
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Métricas mejoradas */}
                    <div className="grid md:grid-cols-3 gap-4">
                      <div className="bg-green-50 rounded-lg p-4 text-center">
                        <h4 className="font-semibold text-green-800 mb-1">Precisión</h4>
                        <div className={`text-2xl font-bold ${
                          analysisData.accuracy >= 0.8 ? 'text-green-600' :
                          analysisData.accuracy >= 0.5 ? 'text-orange-600' : 'text-red-600'
                        }`}>
                          {(analysisData.accuracy * 100).toFixed(1)}%
                        </div>
                        <div className="text-xs text-green-700 mt-1">
                          {analysisData.true_digits.filter((d, i) => d === analysisData.predicted_digits[i]).length} 
                          / {analysisData.true_digits.length} correctos
                        </div>
                      </div>

                      <div className="bg-yellow-50 rounded-lg p-4 text-center">
                        <h4 className="font-semibold text-yellow-800 mb-1">Confianza Promedio</h4>
                        <div className={`text-2xl font-bold ${
                          analysisData.avg_confidence >= 0.8 ? 'text-green-600' :
                          analysisData.avg_confidence >= 0.5 ? 'text-orange-600' : 'text-red-600'
                        }`}>
                          {(analysisData.avg_confidence * 100).toFixed(1)}%
                        </div>
                        <div className="text-xs text-yellow-700 mt-1">
                          Min: {(Math.min(...analysisData.confidences) * 100).toFixed(1)}% | 
                          Max: {(Math.max(...analysisData.confidences) * 100).toFixed(1)}%
                        </div>
                      </div>

                      <div className="bg-indigo-50 rounded-lg p-4 text-center">
                        <h4 className="font-semibold text-indigo-800 mb-1">Estado del Análisis</h4>
                        <div className={`text-sm font-bold ${
                          analysisData.accuracy === 1.0 ? 'text-green-600' : 
                          analysisData.accuracy >= 0.5 ? 'text-orange-600' : 'text-red-600'
                        }`}>
                          {analysisData.accuracy === 1.0 ? '✓ PERFECTO' : 
                           analysisData.accuracy >= 0.5 ? '⚠ PARCIAL' : '✗ NECESITA MEJORA'}
                        </div>
                        <div className="text-xs text-indigo-700 mt-1">
                          Feedback enviado automáticamente
                        </div>
                      </div>
                    </div>

                    {/* Gráfico de Análisis */}
                    <div>
                      <h3 className="text-lg font-semibold mb-4 text-gray-700">Visualización del Análisis</h3>
                      <div className="bg-gray-50 rounded-lg p-4">
                        <img
                          src={`data:image/png;base64,${analysisData.analysis_plot}`}
                          alt="Análisis detallado"
                          className="w-full h-auto rounded shadow-lg"
                        />
                      </div>
                    </div>

                    {/* Información de Aprendizaje */}
                    <div className="bg-gradient-to-r from-purple-50 to-indigo-50 rounded-lg p-4 border border-purple-200">
                      <h4 className="font-semibold text-purple-800 mb-3 flex items-center gap-2">
                        <Brain size={20} />
                        Información de Aprendizaje Continuo
                      </h4>
                      <div className="grid md:grid-cols-2 gap-4 text-sm">
                        <div className="space-y-2">
                          <div>
                            <span className="font-medium text-gray-700">Feedback enviado:</span>
                            <span className="ml-2 text-green-600 font-medium">
                              {analysisData.segmented_digits.length} ejemplos procesados
                            </span>
                          </div>
                          <div>
                            <span className="font-medium text-gray-700">Errores detectados:</span>
                            <span className="ml-2 text-red-600 font-medium">
                              {analysisData.true_digits.length - analysisData.true_digits.filter((d, i) => d === analysisData.predicted_digits[i]).length}
                            </span>
                          </div>
                          <div>
                            <span className="font-medium text-gray-700">Correcciones del usuario:</span>
                            <span className="ml-2 text-orange-600 font-medium">
                              {Object.keys(userCorrections).length}
                            </span>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <div>
                            <span className="font-medium text-gray-700">CAPTCHA ID:</span>
                            <span className="ml-2 text-gray-600 font-mono text-xs">{selectedCaptcha.id.substring(0, 16)}...</span>
                          </div>
                          <div>
                            <span className="font-medium text-gray-700">Análisis realizado:</span>
                            <span className="ml-2 text-gray-600">{new Date().toLocaleString()}</span>
                          </div>
                          <div className="text-xs text-purple-700 bg-purple-100 p-2 rounded">
                            <Brain className="inline mr-1" size={12} />
                            El modelo aprende automáticamente de cada análisis y mejora constantemente su precisión.
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Controles adicionales */}
                    {Object.keys(userCorrections).length > 0 && (
                      <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
                        <h4 className="font-semibold text-orange-800 mb-2">Correcciones Aplicadas</h4>
                        <div className="text-sm text-orange-700">
                          Se han aplicado {Object.keys(userCorrections).length} correcciones. 
                          Estas correcciones han sido enviadas al sistema de aprendizaje para mejorar el modelo.
                        </div>
                        <div className="mt-2">
                          {Object.entries(userCorrections).map(([index, correctedValue]) => (
                            <span key={index} className="inline-block bg-orange-200 text-orange-800 px-2 py-1 rounded text-xs mr-2 mb-1">
                              Pos {parseInt(index) + 1}: {analysisData.predicted_digits[index]} → {correctedValue}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="sticky bottom-0 bg-gray-50 border-t border-gray-200 p-4 rounded-b-2xl">
                <div className="flex gap-3 flex-wrap">
                  <button
                    onClick={closeModal}
                    className="flex-1 bg-gray-600 text-white py-2 px-4 rounded-lg hover:bg-gray-700 
                             transition-colors duration-200 font-medium min-w-0"
                  >
                    Cerrar Análisis
                  </button>
                  <button
                    onClick={reAnalyzeCaptcha}
                    disabled={!analysisData}
                    className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 
                             disabled:opacity-50 disabled:cursor-not-allowed
                             transition-colors duration-200 font-medium flex items-center justify-center gap-2 min-w-0"
                  >
                    <RefreshCw size={16} />
                    Re-analizar
                  </button>
                  {learningStats && learningStats.error_examples >= 10 && (
                    <button
                      onClick={triggerManualRetrain}
                      disabled={isRetraining}
                      className="flex-1 bg-purple-600 text-white py-2 px-4 rounded-lg hover:bg-purple-700 
                               disabled:opacity-50 disabled:cursor-not-allowed
                               transition-colors duration-200 font-medium flex items-center justify-center gap-2 min-w-0"
                    >
                      {isRetraining ? (
                        <Loader2 className="animate-spin" size={16} />
                      ) : (
                        <Brain size={16} />
                      )}
                      {isRetraining ? 'Reentrenando...' : 'Entrenar Ahora'}
                    </button>
                  )}
                </div>
                {learningStats && (
                  <div className="mt-3 text-xs text-gray-600 text-center">
                    Sistema de Aprendizaje: {learningStats.feedback_examples} ejemplos • 
                    Precisión actual: {(learningStats.recent_accuracy * 100).toFixed(1)}% • 
                    {learningStats.is_training ? 'Entrenando modelo...' : 'Modelo listo'}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EnhancedCaptchaInterface;