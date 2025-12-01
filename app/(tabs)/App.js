import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { ActivityIndicator, Alert, Button, FlatList, Image, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';

const API_KEY = 'AIzaSyA_vYRaRh88GoWE2OYzkpOq5M7GzLusAIs'; 

export default function App() {
  const [activeTab, setActiveTab] = useState(0); 
  const [image, setImage] = useState(null);
  const [ingredients, setIngredients] = useState([]);
  const [selectedIngredients, setSelectedIngredients] = useState({});
  const [recipes, setRecipes] = useState([]); 
  const [selectedRecipe, setSelectedRecipe] = useState(null); 
  const [loading, setLoading] = useState(false);

  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.5,
      base64: true,
    });
    
    if (!result.canceled) {
      setImage(result.assets[0]);
      setIngredients([]);
      setSelectedIngredients({});
    }
  };

  const recognizeIngredients = async () => {
    if (!image) return;

    setLoading(true);
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${API_KEY}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: "Подивись на це фото. Напиши ТІЛЬКИ список продуктів/інгредієнтів, які ти бачиш. Формат: один продукт на одному рядку. Без пояснень, тільки список. Пиши українською мовою." },
                  {
                    inline_data: {
                      mime_type: "image/jpeg",
                      data: image.base64 
                    }
                  }
                ],
              },
            ],
          }),
        }
      );

      const data = await response.json();
      
      if (data.error) {
        const errorMessage = data.error.message || "Невідома помилка";
        console.error("API Error:", errorMessage);
        Alert.alert("❌ Не вдалося розпізнати інгредієнти", "Спробуйте обрати інше фото.");
        return;
      }
      
      if (data.candidates && data.candidates[0]?.content?.parts?.[0]) {
        const text = data.candidates[0].content.parts[0].text;
        const ingredientsList = text
          .split('\n')
          .map(item => item.replace(/^[-•*]\s*/, '').trim()) 
          .filter(item => item.length > 0 && !item.includes('Формат') && !item.includes('нет') && !item.includes('немає'));
        
        setIngredients(ingredientsList);
        
        const initialSelection = {};
        ingredientsList.forEach(ing => {
          initialSelection[ing] = false;
        });
        setSelectedIngredients(initialSelection);
        
        setActiveTab(1);
      } else {
        Alert.alert("❌ Не вдалося розпізнати інгредієнти", "Фото не містить чітко видимих продуктів.");
      }

    } catch (error) {
      console.error("Error:", error);
      Alert.alert("❌ Помилка підключення", "Перевірте інтернет-з'єднання.");
    } finally {
      setLoading(false);
    }
  };

  const generateRecipe = async () => {
    const selected = Object.keys(selectedIngredients).filter(ing => selectedIngredients[ing]);
    
    if (selected.length === 0) {
      Alert.alert("⚠️ Виберіть інгредієнти", "Поставте галочки біля продуктів для рецепту.");
      return;
    }

    setLoading(true);
    try {
      const ingredientsList = selected.join(', ');
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${API_KEY}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: `Ти професійний шеф-кухар. У мене є такі інгредієнти: ${ingredientsList}. Запропонуй 1 смачний і простий рецепт, який можна приготувати з цього. Можеш додати базові речі (олія, сіль, перець). Пиши українською мовою. Формат: Назва рецепту, Інгредієнти, Спосіб приготування.` },
                ],
              },
            ],
          }),
        }
      );

      const data = await response.json();
      
      if (data.error) {
        Alert.alert("❌ Помилка API", "Спробуйте ще раз.");
        return;
      }
      
      if (data.candidates && data.candidates[0]?.content?.parts?.[0]) {
        const recipeText = data.candidates[0].content.parts[0].text;
        
        const recipeName = recipeText.split('\n')[0].replace(/^#+\s*/, '').trim() || 'Рецепт без імені';
        
        const newRecipe = {
          id: Date.now().toString(),
          name: recipeName,
          content: recipeText,
          date: new Date().toLocaleDateString('uk-UA'),
        };
        
        setRecipes([newRecipe, ...recipes]);
        Alert.alert("✅ Рецепт створено!", "Перейдіть на вкладку 'Рецепти' для перегляду.");
      } else {
        Alert.alert("❌ Помилка", "Не вдалося створити рецепт.");
      }

    } catch (error) {
      console.error("Error:", error);
      Alert.alert("❌ Помилка підключення", "Перевірте інтернет-з'єднання.");
    } finally {
      setLoading(false);
    }
  };

  const toggleCheckbox = (ingredient) => {
    setSelectedIngredients(prev => ({
      ...prev,
      [ingredient]: !prev[ingredient]
    }));
  };

  const deleteRecipe = (id) => {
    setRecipes(recipes.filter(r => r.id !== id));
    setSelectedRecipe(null);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>👨‍🍳 ChefSnap</Text>

      {/* TAB NAVIGATION */}
      <View style={styles.tabNavigation}>
        <Button 
          title="📸 Фото" 
          onPress={() => setActiveTab(0)} 
          color={activeTab === 0 ? '#f4511e' : '#999'}
        />
        <View style={{ width: 10 }} />
        <Button 
          title="🥘 Вибір" 
          onPress={() => setActiveTab(1)} 
          color={activeTab === 1 ? '#f4511e' : '#999'}
          disabled={ingredients.length === 0}
        />
        <View style={{ width: 10 }} />
        <Button 
          title="📖 Рецепти" 
          onPress={() => setActiveTab(2)} 
          color={activeTab === 2 ? '#f4511e' : '#999'}
          disabled={recipes.length === 0}
        />
      </View>

      {/* TAB 1: PHOTO & RECOGNITION */}
      {activeTab === 0 && (
        <View style={styles.tabContent}>
          <View style={styles.imageContainer}>
            {image ? (
              <Image source={{ uri: image.uri }} style={styles.previewImage} />
            ) : (
              <View style={styles.placeholder}>
                <Text style={{ color: '#888' }}>Фото продуктів з'явиться тут</Text>
              </View>
            )}
          </View>

          <View style={styles.buttonRow}>
            <Button title="📸 Обрати фото" onPress={pickImage} />
            <View style={{ width: 10 }} />
            <Button 
              title="🔍 Розпізнати" 
              onPress={recognizeIngredients} 
              disabled={!image || loading} 
              color="#f4511e" 
            />
          </View>

          {loading && <ActivityIndicator size="large" color="#f4511e" style={{ marginTop: 20 }} />}
        </View>
      )}

      {/* TAB 2: INGREDIENTS & RECIPE */}
      {activeTab === 1 && (
        <View style={styles.tabContent}>
          <Text style={styles.sectionTitle}>Виберіть інгредієнти:</Text>
          
          <ScrollView style={styles.ingredientsList}>
            {ingredients.map((ingredient, index) => (
              <View key={index} style={styles.ingredientItem}>
                <Switch
                  value={selectedIngredients[ingredient] || false}
                  onValueChange={() => toggleCheckbox(ingredient)}
                  style={styles.checkbox}
                />
                <Text style={styles.ingredientText}>{ingredient}</Text>
              </View>
            ))}
          </ScrollView>

          <View style={styles.recipeButtonContainer}>
            <Button 
              title="🔥 Створити рецепт" 
              onPress={generateRecipe} 
              disabled={Object.values(selectedIngredients).every(v => !v) || loading}
              color="#f4511e"
            />
          </View>

          {loading && <ActivityIndicator size="large" color="#f4511e" style={{ marginTop: 20 }} />}
        </View>
      )}

      {/* TAB 3: RECIPES LIST */}
      {activeTab === 2 && !selectedRecipe && (
        <View style={styles.tabContent}>
          <Text style={styles.sectionTitle}>Мої рецепти:</Text>
          
          <FlatList
            data={recipes}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <TouchableOpacity 
                style={styles.recipeListItem}
                onPress={() => setSelectedRecipe(item)}
              >
                <View style={styles.recipeListContent}>
                  <Text style={styles.recipeListTitle}>{item.name}</Text>
                  <Text style={styles.recipeListDate}>{item.date}</Text>
                </View>
                <Text style={styles.recipeListArrow}>›</Text>
              </TouchableOpacity>
            )}
            contentContainerStyle={styles.recipeListContainer}
          />
        </View>
      )}

      {/* TAB 3: RECIPE DETAIL */}
      {activeTab === 2 && selectedRecipe && (
        <View style={styles.tabContent}>
          <View style={styles.recipeDetailHeader}>
            <Button 
              title="← Назад"
              onPress={() => setSelectedRecipe(null)}
            />
            <Button 
              title="🗑️ Видалити"
              onPress={() => deleteRecipe(selectedRecipe.id)}
              color="#d32f2f"
            />
          </View>

          <ScrollView style={styles.recipeDetailContainer}>
            <Text style={styles.recipeDetailTitle}>{selectedRecipe.name}</Text>
            <Text style={styles.recipeDetailDate}>Створено: {selectedRecipe.date}</Text>
            <Text style={styles.recipeDetailText}>{selectedRecipe.content}</Text>
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingTop: 60,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 15,
    color: '#333',
  },
  tabNavigation: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingBottom: 10,
  },
  tabContent: {
    flex: 1,
  },
  imageContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  previewImage: {
    width: '100%',
    height: 250,
    borderRadius: 15,
  },
  placeholder: {
    width: '100%',
    height: 250,
    backgroundColor: '#f0f0f0',
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
    borderStyle: 'dashed'
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
  },
  ingredientsList: {
    marginBottom: 15,
    maxHeight: '60%',
  },
  ingredientItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  checkbox: {
    marginRight: 10,
  },
  ingredientText: {
    fontSize: 16,
    color: '#333',
    flex: 1,
  },
  recipeButtonContainer: {
    marginVertical: 10,
  },
  recipeContainer: {
    marginTop: 20,
    flex: 1,
  },
  recipeText: {
    fontSize: 16,
    lineHeight: 24,
    color: '#333',
    paddingBottom: 40,
  },
  // Recipe List Styles
  recipeListContainer: {
    paddingBottom: 20,
  },
  recipeListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    paddingHorizontal: 15,
    marginVertical: 8,
    backgroundColor: '#f9f9f9',
    borderRadius: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#f4511e',
  },
  recipeListContent: {
    flex: 1,
  },
  recipeListTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 5,
  },
  recipeListDate: {
    fontSize: 12,
    color: '#999',
  },
  recipeListArrow: {
    fontSize: 24,
    color: '#f4511e',
    marginLeft: 10,
  },
  // Recipe Detail Styles
  recipeDetailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
    gap: 10,
  },
  recipeDetailContainer: {
    flex: 1,
  },
  recipeDetailTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  recipeDetailDate: {
    fontSize: 13,
    color: '#999',
    marginBottom: 20,
  },
  recipeDetailText: {
    fontSize: 16,
    lineHeight: 24,
    color: '#333',
    paddingBottom: 40,
  },
});