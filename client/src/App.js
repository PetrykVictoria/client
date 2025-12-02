import React, { useState } from "react";
import {
  Container,
  TextField,
  Button,
  Box,
  Paper,
  Typography,
  Divider,
  Snackbar,
  Alert,
  Stack,
  Tooltip, 
} from "@mui/material";
import "./App.css";

export default function App() {
  const [text, setText] = useState("");
  const [highlighted, setHighlighted] = useState("");
  const [stats, setStats] = useState({ long: 0, complex: 0, misspelled: 0, readability: 0 });
  const [toastOpen, setToastOpen] = useState(false);

  const analyzeText = async () => {
    try {
      const response = await fetch("http://127.0.0.1:5000/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      const { long_sentences, complex_words, synonyms, misspelled_words, corrections, readability_score } = data;

      let highlightedText = text;

      // 1. Підсвічування довгих речень 
      if (long_sentences) {
        long_sentences.forEach(sentence => {
          const regex = new RegExp(sentence.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'), "g");
          highlightedText = highlightedText.replace(regex, `<span class="long-sentence">${sentence}</span>`);
        });
      }

      // 2. Підсвічування складних слів 
      if (complex_words) {
        complex_words.forEach(word => {
          const regex = new RegExp(`\\b${word}\\b`, "gi");
          const synonym = synonyms[word] ? `Пропозиція: ${synonyms[word]}` : 'Складне слово';
          highlightedText = highlightedText.replace(regex, `<span class="complex" title="${synonym}">${word}</span>`);
        });
      }

      // 3. Підсвічування слів з помилками та додавання пропозицій
      if (misspelled_words) {
        misspelled_words.forEach(word => {
          const regex = new RegExp(`\\b${word}\\b`, "gi");
          const suggestion = corrections[word] ? `Можливо, ви мали на увазі: ${corrections[word]}` : 'Орфографічна помилка';
          highlightedText = highlightedText.replace(regex, `<span class="spelling-error" title="${suggestion}">${word}</span>`);
        });
      }

      setHighlighted(highlightedText.replace(/\n/g, "<br />"));
      setStats({ 
        long: long_sentences?.length || 0, 
        complex: complex_words?.length || 0,
        misspelled: misspelled_words?.length || 0,
        readability: readability_score || 0
      });
      setToastOpen(true);

    } catch (err) {
      console.error("Analysis error:", err);
    }
  };

  // Функція для отримання опису оцінки читабельності
  const getReadabilityInfo = (score) => {
    if (score >= 90) return "Дуже легко читати. Зрозуміло для 11-річної дитини.";
    if (score >= 70) return "Досить легко читати. Звичайна розмовна мова.";
    if (score >= 60) return "Простий текст. Легко зрозумілий для 13-15 річних.";
    if (score >= 50) return "Текст середньої складності.";
    if (score >= 30) return "Складно читати. Рівень випускника коледжу.";
    return "Дуже складно читати. Рівень наукового тексту.";
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4, backgroundColor: "#f8f9fa" }}>
      <Typography variant="h4" gutterBottom sx={{ fontWeight: 'bold', color: '#5e35b1' }}>
        LingoLight
      </Typography>

      <TextField
        multiline
        minRows={10}
        fullWidth
        variant="outlined"
        placeholder="Введіть ваш текст для аналізу..."
        value={text}
        onChange={(e) => setText(e.target.value)}
        sx={{ 
          backgroundColor: "white", 
          borderRadius: 2, 
          mb: 2,
          boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
        }}
      />

      <Button
        variant="contained"
        onClick={analyzeText}
        sx={{ 
          backgroundColor: "#5e35b1", 
          "&:hover": { backgroundColor: "#4527a0" }, 
          mb: 4,
          py: 1.5,
          px: 4,
          fontWeight: 'bold',
          borderRadius: 2
        }}
      >
        Аналізувати
      </Button>

      <Box display="flex" gap={4}>
        <Paper sx={{ flex: 2, p: 3, minHeight: 300, borderRadius: 4, boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
          <Typography variant="h6" gutterBottom sx={{ fontWeight: '600' }}>Результат аналізу</Typography>
          <Divider sx={{ mb: 2 }} />
          <div
            dangerouslySetInnerHTML={{ __html: highlighted }}
            style={{ lineHeight: 1.7, fontSize: 16 }}
          />
        </Paper>

        <Paper sx={{ flex: 1, p: 3, borderRadius: 4, boxShadow: '0 4px 12px rgba(0,0,0,0.1)', background: 'linear-gradient(145deg, #ffffff, #f0f0f0)' }}>
          <Typography variant="h6" gutterBottom sx={{ fontWeight: '600' }}>Статистика</Typography>
          <Divider sx={{ mb: 3 }} />
          
          <Stack spacing={3}>
            <Box>
              <Typography variant="h4" sx={{ fontWeight: 'bold', color: '#5e35b1' }}>{stats.long}</Typography>
              <Typography variant="body2" color="text.secondary">Довгі речення</Typography>
            </Box>
            <Box>
              <Typography variant="h4" sx={{ fontWeight: 'bold', color: '#5e35b1' }}>{stats.complex}</Typography>
              <Typography variant="body2" color="text.secondary">Складні слова</Typography>
            </Box>
            <Box>
              <Typography variant="h4" sx={{ fontWeight: 'bold', color: '#c62828' }}>{stats.misspelled}</Typography>
              <Typography variant="body2" color="text.secondary">Орфографічні помилки</Typography>
            </Box>
            <Divider sx={{ my: 1 }} />
            <Tooltip title={getReadabilityInfo(stats.readability)} arrow>
              <Box sx={{ cursor: 'help' }}>
                <Typography variant="h4" sx={{ fontWeight: 'bold', color: '#5e35b1' }}>
                  {stats.readability.toFixed(1)}
                </Typography>
                <Typography variant="body2" color="text.secondary">Оцінка читабельності (Flesch)</Typography>
              </Box>
            </Tooltip>
          </Stack>

          <Typography variant="h6" gutterBottom sx={{ mt: 4, fontWeight: '600' }}>
            Поради
          </Typography>
          <Divider sx={{ mb: 2 }} />
          <Typography variant="body2" color="text.secondary">
            • Наведіть курсор на <span className="complex" style={{padding: '2px 4px'}}>складні слова</span>, щоб побачити простіші синоніми.
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{mt: 1}}>
            • Наведіть на <span className="spelling-error" style={{padding: '2px 4px'}}>слова з помилками</span>, щоб побачити варіанти виправлень.
          </Typography>
        </Paper>
      </Box>

      <Snackbar
        open={toastOpen}
        autoHideDuration={3000}
        onClose={() => setToastOpen(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert severity="success" sx={{ width: "100%" }}>Аналіз завершено ✓</Alert>
      </Snackbar>
    </Container>
  );
}
